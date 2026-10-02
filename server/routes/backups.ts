import { env } from '../db.ts';
import {isSuper} from '../access.ts';
import { getIdentity } from '../auth.ts';
const json=(b:any,status=200)=>Response.json(b,{status});
function authorize(){const user=getIdentity();return {user,error:!user?json({error:'سجّل الدخول أولًا.'},401):!isSuper(user)?json({error:'النسخ الاحتياطية للمالك فقط.'},403):null}}
export function GET(request:Request){const a=authorize();if(a.error)return a.error;const mapId=new URL(request.url).searchParams.get('map_id')||'auja';return json({backups:env.DB.prepare('SELECT id,created_by,created_at,item_count,length(payload) AS size_bytes FROM backups WHERE map_id=? ORDER BY created_at DESC LIMIT 50').bind(mapId).all().results})}
export async function POST(request:Request){
 const a=authorize();if(a.error)return a.error;let body:any;try{body=await request.json()}catch{return json({error:'الطلب غير صالح.'},400)};const mapId=String(body.map_id||'auja');const db=env.DB;
 if(!db.prepare('SELECT id FROM maps WHERE id=?').bind(mapId).first())return json({error:'الخريطة غير موجودة.'},404);
 if(body.action==='create'){
  const rows=db.prepare('SELECT * FROM features WHERE map_id=?').bind(mapId).all().results;const id=crypto.randomUUID(),now=new Date().toISOString();
  db.batch([db.prepare('INSERT INTO backups(id,map_id,created_by,created_at,item_count,payload) VALUES(?,?,?,?,?,?)').bind(id,mapId,a.user!.email,now,rows.length,JSON.stringify(rows)),db.prepare('INSERT INTO audit_logs(id,actor_email,action,entity_type,entity_id,created_at) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),a.user!.email,'create_backup','backup',id,now)]);
  return json({ok:true,id,item_count:rows.length,created_at:now});
 }
 if(body.action==='restore'){
  const backup=db.prepare('SELECT * FROM backups WHERE id=? AND map_id=?').bind(String(body.id||''),mapId).first<any>();if(!backup)return json({error:'النسخة غير موجودة لهذه الخريطة.'},404);
  const rows=JSON.parse(backup.payload);if(!Array.isArray(rows)||rows.length>3000)return json({error:'النسخة غير صالحة.'},422);
  const previous=db.prepare('SELECT * FROM features WHERE map_id=?').bind(mapId).all().results;const now=new Date().toISOString();
  const statements=[db.prepare('INSERT INTO backups(id,map_id,created_by,created_at,item_count,payload) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),mapId,a.user!.email,now,previous.length,JSON.stringify(previous)),db.prepare('DELETE FROM features WHERE map_id=?').bind(mapId)];
  for(const r of rows)statements.push(db.prepare('INSERT INTO features(id,map_id,kind,name,category,subtype,risk_type,likelihood,impact,risk_score,risk_level,status,verification_status,source,notes,geometry,extra_data,visible,created_by,created_at,updated_at,deleted_at,deleted_by,metadata,revision) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(r.id,mapId,r.kind,r.name,r.category,r.subtype,r.risk_type,r.likelihood,r.impact,r.risk_score,r.risk_level,r.status,r.verification_status,r.source,r.notes,r.geometry,r.extra_data,r.visible,r.created_by,r.created_at,r.updated_at,r.deleted_at,r.deleted_by,r.metadata||'{}',Math.max(r.revision||1,Number(previous.find((f:any)=>f.id===r.id)?.revision||0))+1));
  statements.push(db.prepare('INSERT INTO audit_logs(id,actor_email,action,entity_type,entity_id,created_at) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),a.user!.email,'restore_backup','backup',backup.id,now));db.batch(statements);return json({ok:true,item_count:rows.length});
 }
 return json({error:'العملية غير معروفة.'},400);
}
