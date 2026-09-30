import { validGeometry } from "../geometry.ts";
import { env } from "../db.ts";
import type { AppDatabase, Statement } from "../db.ts";
import { getIdentity, publicIdentity } from "../auth.ts";
import { OWNER_EMAIL } from "../config.ts";



function requestedMap(request:Request){return new URL(request.url).searchParams.get("map_id")||"auja";}
const kinds = new Set(["AREA", "POINT", "LINE", "RESOURCE"]);

type Identity = { email: string; name: string; role: "admin" | "viewer" | "denied" };
async function identify(): Promise<Identity | null> { return getIdentity() || publicIdentity(); }
function decodeName(value:string, encoding:string|null){if(encoding!=="percent-encoded-utf-8")return value;try{return decodeURIComponent(value)}catch{return value}}
function json(body:unknown,status=200){return Response.json(body,{status,headers:{"Cache-Control":"no-store"}})}
async function authorized(write=false){const identity=await identify();if(!identity)return {identity:null,response:json({error:"يلزم تسجيل الدخول أولًا."},401)};if(identity.role==="denied")return {identity,response:json({error:"هذا الحساب غير مضاف للنظام."},403)};if(write&&identity.role!=="admin")return {identity,response:json({error:"لا تملك صلاحية تعديل البيانات."},403)};return {identity,response:null}}
function safeText(v:any,max=800){return typeof v==="string"?v.trim().slice(0,max):""}
function audit(db:AppDatabase,who:string,action:string,id:string,oldValue:any,newValue:any){return db.prepare("INSERT INTO audit_logs (id, actor_email, action, entity_type, entity_id, old_value, new_value, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(crypto.randomUUID(),who,action,"feature",id,oldValue?JSON.stringify(oldValue):null,newValue?JSON.stringify(newValue):null,new Date().toISOString())}

export async function GET(request:Request){
  const MAP_ID=requestedMap(request);
  const auth=await authorized();if(auth.response)return auth.response;
  const db=env.DB;if(!db)return json({error:"قاعدة البيانات غير متاحة مؤقتًا."},503);
  const me=auth.identity!;
  const map=db.prepare("SELECT visible FROM maps WHERE id=?").bind(MAP_ID).first<any>();if(!map||(me.role!=="admin"&&map.visible!==1))return json({error:"الخريطة غير متاحة."},404);
  const stamp=new Date().toISOString();
  const recentLogin=await db.prepare("SELECT id FROM audit_logs WHERE actor_email=? AND action='login' AND created_at>? LIMIT 1").bind(me.email,new Date(Date.now()-8*60*60*1000).toISOString()).first();
  if(me.email!=="guest"&&!recentLogin)await db.prepare("INSERT INTO audit_logs(id,actor_email,action,entity_type,created_at) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),me.email,"login","session",stamp).run();
  const rows=await db.prepare(`SELECT id, kind, name, category, subtype, risk_type, likelihood, impact, risk_score, risk_level, status, verification_status, visible, notes, source, geometry, extra_data, updated_at, deleted_at FROM features WHERE map_id = ? AND ${me.role==="admin"?"1=1":"visible = 1 AND deleted_at IS NULL"} ORDER BY updated_at DESC`).bind(MAP_ID).all<any>();
  const features=(rows.results||[]).map((r:any)=>({...r,geometry:safeJson(r.geometry),visible:Number(r.visible),properties:{...(safeJson(r.extra_data)||{}),deleted_at:r.deleted_at}}));
  const users=me.role==="admin"?(await db.prepare("SELECT email, display_name, role, active, last_login_at FROM users WHERE role='viewer' ORDER BY created_at DESC").all<any>()).results||[]:[];
  const logs=me.role==="admin"?(await db.prepare("SELECT id, actor_email, action, entity_type, entity_id, created_at FROM audit_logs ORDER BY created_at DESC LIMIT 20").all<any>()).results||[]:[];
  return json({role:me.role,email:me.email,name:me.name,features,users,logs});
}
function safeJson(s:string){try{return JSON.parse(s)}catch{return null}}

export async function POST(request:Request){
  const auth=await authorized(true);if(auth.response)return auth.response;
  const db=env.DB;if(!db)return json({error:"قاعدة البيانات غير متاحة مؤقتًا."},503);
  let input:any;try{input=await request.json()}catch{return json({error:"بيانات الطلب غير صالحة."},400)}
  const MAP_ID=safeText(input.map_id||"auja",80);if(!db.prepare("SELECT id FROM maps WHERE id=?").bind(MAP_ID).first())return json({error:"الخريطة غير موجودة."},404);
  const kind=safeText(input.kind,20);const name=safeText(input.name,180);const geometry=input.geometry;
  if(!kinds.has(kind)||!name||!validGeometry(geometry,kind))return json({error:"راجع نوع العنصر والاسم والشكل الجغرافي."},400);
  const likelihood=Number(input.likelihood),impact=Number(input.impact);const isArea=kind==="AREA";
  if(isArea&&(!Number.isInteger(likelihood)||likelihood<1||likelihood>5||!Number.isInteger(impact)||impact<1||impact>5||!safeText(input.risk_type,80)))return json({error:"أدخل نوع الخطر والاحتمالية والأثر من 1 إلى 5."},400);
  const allowedSubtypes:Record<string,string[]>={"الصحة":["مستشفى","مركز طبي","عيادة","صيدلية"],"الهلال الأحمر الفلسطيني":["مواقع نقاط الإسعاف والطوارئ","إدارة الكوارث","الإسعاف الأولي","مركز الهلال الأحمر"],"الدفاع المدني الفلسطيني":["مقر فرقة متطوعين","مخزن معدات المتطوعين","مركز دفاع مدني"]};
  const category=safeText(input.category,100),subtype=safeText(input.subtype,100);
  if(allowedSubtypes[category]&&!allowedSubtypes[category].includes(subtype))return json({error:"النوع الفرعي لا يطابق الفئة الرئيسية."},400);
  const id=crypto.randomUUID(),now=new Date().toISOString(),score=isArea?likelihood*impact:null;
  const level=isArea?(score!>=15?"مرتفع":score!>=6?"متوسط":"منخفض"):safeText(input.risk_level,30);
  const row={id,kind,name,category,subtype,risk_type:safeText(input.risk_type,100),likelihood:isArea?likelihood:null,impact:isArea?impact:null,risk_score:score,risk_level:level,status:safeText(input.status,80),verification_status:safeText(input.verification_status,40)||"يحتاج تحقق",source:safeText(input.source,300),notes:safeText(input.notes,4000),geometry,visible:input.visible===false?0:1,created_by:auth.identity!.email,created_at:now,updated_at:now};
  try{const insert=db.prepare("INSERT INTO features (id,map_id,kind,name,category,subtype,risk_type,likelihood,impact,risk_score,risk_level,status,verification_status,source,notes,geometry,extra_data,visible,created_by,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(id,MAP_ID,row.kind,row.name,row.category||null,row.subtype||null,row.risk_type||null,row.likelihood,row.impact,row.risk_score,row.risk_level||null,row.status||null,row.verification_status,row.source||null,row.notes||null,JSON.stringify(geometry),input.extra_data?JSON.stringify(input.extra_data):null,row.visible,row.created_by,now,now);await db.batch([insert,audit(db,auth.identity!.email,"create",id,null,row)]);return json({ok:true,id})}catch(e){console.error("feature create failed",e);return json({error:"تعذر حفظ العنصر. حاول مرة أخرى."},500)}
}

export async function DELETE(request:Request){const auth=await authorized(true);if(auth.response)return auth.response;const db=env.DB;if(!db)return json({error:"قاعدة البيانات غير متاحة."},503);const id=new URL(request.url).searchParams.get("id");if(!id)return json({error:"معرّف العنصر مطلوب."},400);const old=await db.prepare("SELECT * FROM features WHERE id = ? AND deleted_at IS NULL").bind(id).first<any>();if(!old)return json({error:"العنصر غير موجود."},404);const now=new Date().toISOString();await db.batch([db.prepare("UPDATE features SET deleted_at = ?, deleted_by = ?, updated_at = ? WHERE id = ?").bind(now,auth.identity!.email,now,id),audit(db,auth.identity!.email,"soft_delete",id,old,{deleted_at:now})]);return json({ok:true})}

export async function PATCH(request:Request){
  const auth=await authorized(true);if(auth.response)return auth.response;const db=env.DB;if(!db)return json({error:"قاعدة البيانات غير متاحة."},503);
  const u=new URL(request.url),id=u.searchParams.get("id");if(!id)return json({error:"معرّف العنصر مطلوب."},400);
  const old=await db.prepare("SELECT * FROM features WHERE id = ?").bind(id).first<any>();if(!old)return json({error:"العنصر غير موجود."},404);
  if(u.searchParams.get("restore")==="1"){const now=new Date().toISOString();await db.batch([db.prepare("UPDATE features SET deleted_at = NULL, deleted_by = NULL, updated_at = ? WHERE id = ?").bind(now,id),audit(db,auth.identity!.email,"restore",id,old,{deleted_at:null})]);return json({ok:true})}
  let body:any;try{body=await request.json()}catch{return json({error:"بيانات التعديل غير صالحة."},400)}
  const geometry=body.geometry??safeJson(old.geometry);if(!validGeometry(geometry,old.kind))return json({error:"شكل العنصر غير صالح."},400);
  const name=body.name===undefined?old.name:safeText(body.name,180);if(!name)return json({error:"اسم العنصر مطلوب."},400);
  const likelihood=body.likelihood===undefined?old.likelihood:Number(body.likelihood),impact=body.impact===undefined?old.impact:Number(body.impact);
  if(old.kind==="AREA"&&(body.likelihood!==undefined||body.impact!==undefined)&&(!Number.isInteger(likelihood)||likelihood<1||likelihood>5||!Number.isInteger(impact)||impact<1||impact>5))return json({error:"الاحتمالية والأثر يجب أن يكونا بين 1 و5."},400);
  const assessed=old.kind==="AREA"&&Number.isInteger(likelihood)&&Number.isInteger(impact)&&likelihood>=1&&impact>=1;const score=assessed?likelihood*impact:old.risk_score;const computed=assessed?(score>=15?"مرتفع":score>=6?"متوسط":"منخفض"):old.risk_level;
  const visible=typeof body.visible==="boolean"?Number(body.visible):Number(old.visible);const verification=body.verification_status===undefined?old.verification_status:safeText(body.verification_status,50);
  const updated={...old,name,category:body.category===undefined?old.category:safeText(body.category,100),subtype:body.subtype===undefined?old.subtype:safeText(body.subtype,100),risk_type:body.risk_type===undefined?old.risk_type:safeText(body.risk_type,100),likelihood:old.kind==="AREA"?likelihood:old.likelihood,impact:old.kind==="AREA"?impact:old.impact,risk_score:score,risk_level:computed,status:body.status===undefined?old.status:safeText(body.status,80),verification_status:verification,source:body.source===undefined?old.source:safeText(body.source,300),notes:body.notes===undefined?old.notes:safeText(body.notes,4000),geometry,visible,updated_at:new Date().toISOString()};
  const allowed:Record<string,string[]>={"الصحة":["مستشفى","مركز طبي","عيادة","صيدلية"],"الهلال الأحمر الفلسطيني":["مواقع نقاط الإسعاف والطوارئ","إدارة الكوارث","الإسعاف الأولي","مركز الهلال الأحمر"],"الدفاع المدني الفلسطيني":["مقر فرقة متطوعين","مخزن معدات المتطوعين","مركز دفاع مدني"]};
  if(old.kind==="POINT"&&(updated.category!==old.category||updated.subtype!==old.subtype)&&allowed[updated.category]&&!allowed[updated.category].includes(updated.subtype))return json({error:"النوع الفرعي لا يطابق الفئة الرئيسية."},400);
  try{await db.batch([db.prepare("UPDATE features SET name=?,category=?,subtype=?,risk_type=?,likelihood=?,impact=?,risk_score=?,risk_level=?,status=?,verification_status=?,source=?,notes=?,geometry=?,visible=?,updated_at=? WHERE id=?").bind(updated.name,updated.category,updated.subtype,updated.risk_type,updated.likelihood,updated.impact,updated.risk_score,updated.risk_level,updated.status,updated.verification_status,updated.source,updated.notes,JSON.stringify(geometry),visible,updated.updated_at,id),audit(db,auth.identity!.email,"update",id,old,updated)]);return json({ok:true})}catch(e){console.error("feature update failed",e);return json({error:"تعذر حفظ التعديلات."},500)}
}
