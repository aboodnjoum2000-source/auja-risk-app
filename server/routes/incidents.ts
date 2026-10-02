import {env} from '../db.ts';
import {isSuper} from '../access.ts';
import {getIdentity} from '../auth.ts';
import {validateIncident} from '../incident-model.ts';
const json=(body:any,status=200)=>Response.json(body,{status});
function authorized(){return isSuper(getIdentity())}
function decode(row:any){return {...JSON.parse(row.payload),id:row.id,map_id:row.map_id,created_at:row.created_at,updated_at:row.updated_at}}
export function GET(request:Request){
 if(!authorized())return json({error:'سجل الأحداث متاح للإدارة فقط.'},403);
 const map=new URL(request.url).searchParams.get('map_id')||'auja';
 if(!env.DB.prepare('SELECT id FROM maps WHERE id=?').bind(map).first())return json({error:'الخريطة غير موجودة.'},404);
 return json({incidents:env.DB.prepare('SELECT * FROM incidents WHERE map_id=? ORDER BY updated_at DESC').bind(map).all().results.map(decode)});
}
export async function POST(request:Request){return save(request,false)}
export async function PATCH(request:Request){return save(request,true)}
async function save(request:Request,edit:boolean){
 if(!authorized())return json({error:'تسجيل وتعديل الأحداث متاح للإدارة فقط.'},403);
 let body:any;try{body=await request.json()}catch{return json({error:'بيانات البلاغ غير صالحة.'},400)}
 const old=edit?env.DB.prepare('SELECT * FROM incidents WHERE id=?').bind(new URL(request.url).searchParams.get('id')).first<any>():null;
 if(edit&&!old)return json({error:'الحدث غير موجود.'},404);
 const payload=validateIncident(body);if(!payload)return json({error:'راجع نوع الحدث والجهة والوصف والإحداثيات وبيانات التدخل.'},400);
 const map=edit?old.map_id:(typeof body.map_id==='string'?body.map_id:'auja');
 if(!env.DB.prepare('SELECT id FROM maps WHERE id=?').bind(map).first())return json({error:'الخريطة غير موجودة.'},404);
 const id=edit?old.id:crypto.randomUUID(),now=new Date().toISOString(),user=getIdentity()!;
 const mutation=edit?env.DB.prepare('UPDATE incidents SET payload=?,updated_at=? WHERE id=?').bind(JSON.stringify(payload),now,id):env.DB.prepare('INSERT INTO incidents(id,map_id,payload,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?)').bind(id,map,JSON.stringify(payload),user.email,now,now);
 env.DB.batch([mutation,env.DB.prepare('INSERT INTO audit_logs(id,actor_email,action,entity_type,entity_id,old_value,new_value,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),user.email,edit?'update_incident':'create_incident','incident',id,old?.payload||null,JSON.stringify(payload),now)]);
 return json({ok:true,id});
}
