import {env} from '../db.ts';
import {getIdentity,hashPassword} from '../auth.ts';
import {OWNER_EMAIL} from '../config.ts';
import {isSuper} from '../access.ts';
const json=(b:any,status=200)=>Response.json(b,{status});
export function GET(){if(!isSuper(getIdentity()))return json({error:'إدارة الصلاحيات للمدير الأعلى فقط.'},403);return json({users:env.DB.prepare('SELECT email,display_name,role,active,map_scope,last_login_at FROM users WHERE email<>? ORDER BY created_at DESC').bind(OWNER_EMAIL).all().results.map((r:any)=>({...r,map_scope:JSON.parse(r.map_scope||'[]')}))})}
export async function POST(request:Request){
 const user=getIdentity();if(!isSuper(user))return json({error:'إدارة المستخدمين للمدير الأعلى فقط.'},403);
 let b:any;try{b=await request.json()}catch{return json({error:'بيانات غير صالحة.'},400)}
 const email=String(b.email||'').trim().toLowerCase(),password=String(b.password||''),old=env.DB.prepare('SELECT email,display_name,role,map_scope,active FROM users WHERE email=?').bind(email).first<any>();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||email===OWNER_EMAIL)return json({error:'البريد غير صالح أو يخص المالك.'},400);
 if(!old&&!password||password&&(password.length<12||password.length>128))return json({error:'يلزم للمستخدم الجديد كلمة مرور من 12 إلى 128 حرفًا.'},400);
 const role=['viewer','partner','editor','reviewer','administrator','super_admin'].includes(b.role)?b.role:'viewer';
 const scope=Array.isArray(b.map_scope)?[...new Set(b.map_scope)]:[];if(scope.some((id:any)=>typeof id!=='string'||!env.DB.prepare('SELECT id FROM maps WHERE id=?').bind(id).first()))return json({error:'نطاق الخرائط غير صالح.'},400);
 const name=String(b.display_name||email).trim().slice(0,140),now=new Date().toISOString();
 const statements=[old?env.DB.prepare('UPDATE users SET display_name=?,role=?,map_scope=?,active=1 WHERE email=?').bind(name,role,JSON.stringify(scope),email):env.DB.prepare('INSERT INTO users(email,display_name,role,map_scope,active,created_at,password_hash) VALUES(?,?,?,?,1,?,?)').bind(email,name,role,JSON.stringify(scope),now,hashPassword(password))];
 if(old&&password)statements.push(env.DB.prepare('UPDATE users SET password_hash=? WHERE email=?').bind(hashPassword(password),email));
 statements.push(env.DB.prepare('DELETE FROM sessions WHERE email=?').bind(email),env.DB.prepare('INSERT INTO audit_logs(id,actor_email,action,entity_type,entity_id,old_value,new_value,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),user!.email,'change_permissions','user',email,old?JSON.stringify(old):null,JSON.stringify({email,name,role,map_scope:scope}),now));env.DB.batch(statements);return json({ok:true});
}
export async function DELETE(request:Request){const user=getIdentity();if(!isSuper(user))return json({error:'صلاحية المدير الأعلى مطلوبة.'},403);const email=new URL(request.url).searchParams.get('email');if(!email||email===OWNER_EMAIL)return json({error:'لا يمكن تعطيل حساب المالك.'},400);const old=env.DB.prepare('SELECT email,role,active FROM users WHERE email=?').bind(email).first();if(!old)return json({error:'المستخدم غير موجود.'},404);env.DB.batch([env.DB.prepare('UPDATE users SET active=0 WHERE email=?').bind(email),env.DB.prepare('DELETE FROM sessions WHERE email=?').bind(email),env.DB.prepare('INSERT INTO audit_logs(id,actor_email,action,entity_type,entity_id,old_value,new_value,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),user!.email,'disable_user','user',email,JSON.stringify(old),JSON.stringify({active:0}),new Date().toISOString())]);return json({ok:true})}
