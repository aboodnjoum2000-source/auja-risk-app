import {env} from '../db.ts';
import {isSuper} from '../access.ts';
import {getIdentity} from '../auth.ts';
import {validateIncident} from '../incident-model.ts';
const json=(body:any,status=200)=>Response.json(body,{status});
const authorized=()=>isSuper(getIdentity());
function decode(row:any){return {...JSON.parse(row.payload),id:row.id,map_id:row.map_id,created_at:row.created_at,updated_at:row.updated_at}}
function record(old:any,payload:any,action:string){const now=new Date(Math.max(Date.now(),Date.parse(old.updated_at)+1)).toISOString();env.DB.batch([env.DB.prepare('UPDATE incidents SET payload=?,updated_at=? WHERE id=?').bind(JSON.stringify(payload),now,old.id),env.DB.prepare('INSERT INTO audit_logs(id,actor_email,action,entity_type,entity_id,old_value,new_value,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),getIdentity()!.email,action,'incident',old.id,old.payload,JSON.stringify(payload),now)]);return json({ok:true,id:old.id})}
export function GET(request:Request){if(!authorized())return json({error:'سجل الأحداث متاح للإدارة فقط.'},403);const map=new URL(request.url).searchParams.get('map_id')||'auja';if(!env.DB.prepare('SELECT id FROM maps WHERE id=?').bind(map).first())return json({error:'الخريطة غير موجودة.'},404);return json({incidents:env.DB.prepare('SELECT * FROM incidents WHERE map_id=? ORDER BY updated_at DESC').bind(map).all().results.map(decode)})}
export async function POST(request:Request){return save(request,false)}
export async function PATCH(request:Request){return save(request,true)}
async function save(request:Request,edit:boolean){
 if(!authorized())return json({error:'تسجيل وتعديل الأحداث متاح للإدارة فقط.'},403);
 let body:any;try{body=await request.json()}catch{return json({error:'بيانات البلاغ غير صالحة.'},400)}if(!body||typeof body!=='object'||Array.isArray(body))return json({error:'بيانات البلاغ غير صالحة.'},400);
 const old=edit?env.DB.prepare('SELECT * FROM incidents WHERE id=?').bind(new URL(request.url).searchParams.get('id')).first<any>():null;if(edit&&!old)return json({error:'الحدث غير موجود.'},404);
 if(old&&body.expected_updated_at&&body.expected_updated_at!==old.updated_at)return json({error:'تغير الحدث منذ فتحه. حدّث السجل وراجع أحدث بياناته.'},409);
 const previous=old?JSON.parse(old.payload):{};
 if(edit&&body.action==='restore')return previous.deleted_at?record(old,{...previous,deleted_at:null,deleted_by:null},'restore_incident'):json({ok:true,id:old.id});
 if(previous.deleted_at)return json({error:'استعد الحدث من سلة المحذوفات قبل تعديله.'},409);
 const payload=validateIncident({...previous,...body});if(!payload)return json({error:'راجع نوع الحدث والجهة والوصف والإحداثيات وبيانات التدخل.'},400);
 if(edit)return record(old,payload,previous.status!==payload.status?'change_incident_status':'update_incident');
 const map=typeof body.map_id==='string'?body.map_id:'auja';if(!env.DB.prepare('SELECT id FROM maps WHERE id=?').bind(map).first())return json({error:'الخريطة غير موجودة.'},404);
 const id=crypto.randomUUID(),now=new Date().toISOString(),user=getIdentity()!;
 env.DB.batch([env.DB.prepare('INSERT INTO incidents(id,map_id,payload,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?)').bind(id,map,JSON.stringify(payload),user.email,now,now),env.DB.prepare('INSERT INTO audit_logs(id,actor_email,action,entity_type,entity_id,old_value,new_value,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),user.email,'create_incident','incident',id,null,JSON.stringify(payload),now)]);return json({ok:true,id});
}
export async function DELETE(request:Request){if(!authorized())return json({error:'حذف الأحداث متاح للإدارة فقط.'},403);const url=new URL(request.url),old=env.DB.prepare('SELECT * FROM incidents WHERE id=?').bind(url.searchParams.get('id')).first<any>();if(!old)return json({error:'الحدث غير موجود.'},404);const previous=JSON.parse(old.payload);if(previous.deleted_at)return json({ok:true,id:old.id});if(url.searchParams.get('updated_at')&&url.searchParams.get('updated_at')!==old.updated_at)return json({error:'تغير الحدث. أعد تحميل السجل قبل حذفه.'},409);return record(old,{...previous,deleted_at:new Date().toISOString(),deleted_by:getIdentity()!.email},'soft_delete_incident')}
