import { env } from '../db.ts';
import { getIdentity, hashPassword } from '../auth.ts';
import { OWNER_EMAIL } from '../config.ts';

const json = (body: any, status = 200) => Response.json(body, { status });
function owner() { const user = getIdentity(); return { user, error: !user ? json({error:'سجّل الدخول أولًا.'},401) : user.role !== 'admin' ? json({error:'هذه العملية متاحة للمالك فقط.'},403) : null }; }
export async function POST(request: Request) {
  const auth=owner(); if(auth.error)return auth.error;
  let body:any;try{body=await request.json()}catch{return json({error:'بيانات غير صالحة.'},400)}
  const email=String(body.email||'').trim().toLowerCase();const password=String(body.password||'');
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||email===OWNER_EMAIL)return json({error:'أدخل بريدًا صالحًا للمشاهد.'},400);
  if(password.length<12||password.length>128)return json({error:'كلمة مرور المشاهد يجب أن تكون من 12 إلى 128 حرفًا.'},400);
  const name=String(body.display_name||email).trim().slice(0,140)||email;
  const now=new Date().toISOString();
  env.DB.batch([
    env.DB.prepare("INSERT INTO users(email,display_name,role,active,created_at,password_hash) VALUES(?,?,'viewer',1,?,?) ON CONFLICT(email) DO UPDATE SET display_name=excluded.display_name,password_hash=excluded.password_hash,role='viewer',active=1").bind(email,name,now,hashPassword(password)),
    env.DB.prepare('DELETE FROM sessions WHERE email=?').bind(email),
    env.DB.prepare('INSERT INTO audit_logs(id,actor_email,action,entity_type,entity_id,new_value,created_at) VALUES(?,?,?,?,?,?,?)').bind(crypto.randomUUID(),auth.user!.email,'save_viewer','user',email,JSON.stringify({email,name,role:'viewer'}),now)
  ]);
  return json({ok:true});
}
export async function DELETE(request: Request) {
  const auth=owner();if(auth.error)return auth.error;
  const email=new URL(request.url).searchParams.get('email')?.trim().toLowerCase();if(!email||email===OWNER_EMAIL)return json({error:'البريد غير صالح.'},400);
  env.DB.batch([
    env.DB.prepare('UPDATE users SET active=0 WHERE email=?').bind(email),
    env.DB.prepare('DELETE FROM sessions WHERE email=?').bind(email),
    env.DB.prepare('INSERT INTO audit_logs(id,actor_email,action,entity_type,entity_id,created_at) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),auth.user!.email,'disable_viewer','user',email,new Date().toISOString())
  ]);
  return json({ok:true});
}
