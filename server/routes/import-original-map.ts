import { env } from "../db.ts";
import type { AppDatabase, Statement } from "../db.ts";
import { getIdentity, publicIdentity } from "../auth.ts";
import { OWNER_EMAIL } from "../config.ts";

import { readFileSync } from "node:fs";
const sourceMap=JSON.parse(readFileSync(new URL("../../data-source/auja-risk-2026-09-30.json", import.meta.url), "utf8"));


export async function POST(){
 const identity=getIdentity();const email=identity?.email;if(!identity)return Response.json({error:"سجّل الدخول أولًا."},{status:401});if(identity.role!=="admin")return Response.json({error:"الاستيراد متاح للمالك فقط."},{status:403});
 return importSource(email!);
}
export async function importSource(email:string){
 const db=env.DB;const existing=await db.prepare("SELECT COUNT(*) AS total FROM features WHERE map_id='auja'").first<{total:number}>();if((existing?.total||0)>0)return Response.json({error:"توجد بيانات مسجلة مسبقًا. صدّرها أو احفظ نسخة احتياطية قبل الاستيراد."},{status:409});
 const now=new Date().toISOString();const features=(sourceMap as any).features as any[];if(!Array.isArray(features)||features.length>100)return Response.json({error:"ملف المصدر غير صالح."},{status:422});
 const visibleCount=features.filter((f:any)=>f.properties?.visible!==false).length;
 const statements=[] as Statement[];
 for(let i=0;i<features.length;i++){
  const feature=features[i],p=feature.properties||{},g=feature.geometry;if(!g||!g.type)continue;
  const kind=g.type==="Point"?(p.category==="الموارد والتجهيزات"?"RESOURCE":"POINT"):g.type==="LineString"?"LINE":g.type==="Polygon"||g.type==="MultiPolygon"?"AREA":null;if(!kind)continue;
  const id=`src-${String(i+1).padStart(3,"0")}`;const name=typeof p.name==="string"&&p.name.trim()?p.name.trim():"غير مسمى";
  const rawRisk=p.risk;const riskLevel=rawRisk==="high"?"مرتفع":rawRisk==="medium"?"متوسط":rawRisk==="low"?"منخفض":rawRisk?"قيد التقييم":null;
  const verification=p.verification==="مؤكد"?"موثّق":p.verification||"يحتاج تحقق";
  const category=p.parentCategory||p.category||"";const subtype=p.siteType||"";const riskType=kind==="AREA"?(p.hazardType||p.siteType||p.category||"خطر يحتاج تصنيف"):"";
  const status=p.roadStatus||p.operationalStatus||p.pointStatus||"غير معروف";const source=p.source||p.riskSource||"ملف خريطة العوجا 2026-09-30";const notes=p.description||p.notes||"";
  const visible=p.visible===false?0:1;
  statements.push(db.prepare("INSERT INTO features(id,map_id,kind,name,category,subtype,risk_type,likelihood,impact,risk_score,risk_level,status,verification_status,source,notes,geometry,extra_data,visible,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(id,"auja",kind,name,category,subtype,riskType,Number.isInteger(p.likelihood)?p.likelihood:null,Number.isInteger(p.impact)?p.impact:null,Number.isFinite(p.score)?p.score:null,riskLevel,status,verification,source,notes,JSON.stringify(g),JSON.stringify(p),visible,email,now,now));
 }
 statements.push(db.prepare("INSERT INTO audit_logs(id,actor_email,action,entity_type,entity_id,new_value,created_at) VALUES(?,?,?,?,?,?,?)").bind(crypto.randomUUID(),email,"import_original_map","map", "auja",JSON.stringify({count:statements.length,source:"auja-risk-2026-09-30.geojson"}),now));
 try{await db.batch(statements);return Response.json({ok:true,count:features.length,visible:visibleCount,hidden:features.length-visibleCount}, {headers:{"Cache-Control":"no-store"}})}catch(e){console.error("original map import failed",e);return Response.json({error:"تعذر استيراد البيانات. تحقق من النسخة الاحتياطية وحاول مرة أخرى."},{status:500})}
}
