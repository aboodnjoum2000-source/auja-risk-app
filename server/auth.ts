import { AsyncLocalStorage } from 'node:async_hooks';
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { db, sqlite } from './db.ts';
import { ROLE_LABELS } from './core-model.ts';
import { OWNER_EMAIL, IS_PRODUCTION, PUBLIC_VIEWING } from './config.ts';

export type Identity = { email: string; name: string; role: string; map_scope?: string[] };
export const requestContext = new AsyncLocalStorage<Request>();
const SESSION_SECONDS = 60 * 60 * 24 * 7;
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
export function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}
function verifyPassword(password: string, stored: string) {
  try { const [salt, digest] = stored.split(':'); const actual = scryptSync(password, salt, 64); const expected = Buffer.from(digest, 'hex'); return actual.length === expected.length && timingSafeEqual(actual, expected); }
  catch { return false; }
}
const dummyHash = hashPassword(randomBytes(32).toString('hex'));
export function currentSession() {
  const request = requestContext.getStore();
  const token = request?.headers.get('cookie')?.split(';').map(s => s.trim()).find(s => s.startsWith('risk_session='))?.slice('risk_session='.length);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  return db.prepare(`SELECT u.email,u.display_name,u.role,u.map_scope,u.active,s.expires_at,s.token_hash FROM sessions s JOIN users u ON u.email=s.email WHERE s.token_hash=? AND s.expires_at>? AND u.active=1`).bind(hashToken(token), new Date().toISOString()).first<any>() || null;
}
function parseScope(raw:string){try{const v=JSON.parse(raw);return Array.isArray(v)?v.filter(x=>typeof x==='string'):[]}catch{return []}}
export function getIdentity(): Identity | null {
  const session = currentSession();
  return session ? { email: session.email, name: session.display_name, role: session.email === OWNER_EMAIL ? 'admin' : (ROLE_LABELS[session.role]?session.role:'viewer'),map_scope:parseScope(session.map_scope) } : null;
}
export function publicIdentity(): Identity | null { return PUBLIC_VIEWING ? { email: 'guest', name: 'زائر', role: 'viewer' } : null; }
export function cookie(token: string, age = SESSION_SECONDS) {
  return `risk_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${age}${IS_PRODUCTION ? '; Secure' : ''}`;
}
const json = (body: any, status = 200, cookieValue?: string) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...(cookieValue ? { 'Set-Cookie': cookieValue } : {}) } });

export async function login(request: Request) {
  let input: any; try { input = await request.json(); } catch { return json({ error: 'بيانات الدخول غير صالحة.' }, 400); }
  const email = String(input.email || '').trim().toLowerCase(); const password = String(input.password || '');
  if (email.length > 254 || password.length > 256) return json({ error: 'بيانات الدخول غير صحيحة.' }, 401);
  const user = db.prepare('SELECT * FROM users WHERE email=?').bind(email).first<any>();
  const valid = verifyPassword(password, user?.password_hash || dummyHash);
  if (!valid || !user || user.active !== 1) return json({ error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' }, 401);
  const token = randomBytes(32).toString('hex'); const now = new Date().toISOString();
  db.batch([
    db.prepare('DELETE FROM sessions WHERE expires_at<?').bind(now),
    db.prepare('INSERT INTO sessions(token_hash,email,expires_at) VALUES(?,?,?)').bind(hashToken(token), email, new Date(Date.now() + SESSION_SECONDS * 1000).toISOString()),
    db.prepare('UPDATE users SET last_login_at=? WHERE email=?').bind(now, email),
    db.prepare('INSERT INTO audit_logs(id,actor_email,action,entity_type,created_at) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(), email, 'login', 'session', now)
  ]);
  return json({ ok: true, email, name: user.display_name, role: email === OWNER_EMAIL ? 'admin' : (ROLE_LABELS[user.role]?user.role:'viewer') }, 200, cookie(token));
}
export function logout() {
  const session = currentSession(); if (session) db.prepare('DELETE FROM sessions WHERE token_hash=?').bind(session.token_hash).run();
  return json({ ok: true }, 200, cookie('', 0));
}
export function me() { return json({ user: getIdentity(), publicViewing: PUBLIC_VIEWING }); }
export async function changePassword(request: Request) {
  const identity = getIdentity(); if (!identity) return json({ error: 'سجّل الدخول أولًا.' }, 401);
  let body: any; try { body = await request.json(); } catch { return json({ error: 'بيانات غير صالحة.' }, 400); }
  const oldPassword = String(body.oldPassword || ''); const password = String(body.password || '');
  const user = db.prepare('SELECT password_hash FROM users WHERE email=?').bind(identity.email).first<any>();
  if (oldPassword.length > 256 || !verifyPassword(oldPassword, user.password_hash)) return json({ error: 'كلمة المرور الحالية غير صحيحة.' }, 400);
  if (password.length < 12 || password.length > 128) return json({ error: 'كلمة المرور الجديدة يجب أن تكون من 12 إلى 128 حرفًا.' }, 400);
  db.batch([db.prepare('UPDATE users SET password_hash=? WHERE email=?').bind(hashPassword(password), identity.email), db.prepare('DELETE FROM sessions WHERE email=?').bind(identity.email)]);
  return json({ ok: true }, 200, cookie('', 0));
}
export function initializeOwner() {
  const existing = db.prepare('SELECT email FROM users WHERE email=?').bind(OWNER_EMAIL).first();
  if (existing) return;
  const password = process.env.ADMIN_PASSWORD || '';
  if (password.length < 12 || password.length > 128) throw new Error('Set ADMIN_PASSWORD to 12–128 characters, or run node scripts/setup.mjs first.');
  db.prepare("INSERT INTO users(email,display_name,role,active,created_at,password_hash) VALUES(?,?,'admin',1,?,?)").bind(OWNER_EMAIL, process.env.ADMIN_NAME || 'عبد الرحمن نجوم', new Date().toISOString(), hashPassword(password)).run();
}
