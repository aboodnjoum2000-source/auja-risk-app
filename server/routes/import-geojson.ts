import { env } from '../db.ts';
import { getIdentity } from '../auth.ts';
import {isSuper} from '../access.ts';
import {validMetadata,defaultMetadata} from '../core-model.ts';
import { validGeometry } from '../geometry.ts';
const json=(b:any,status=200)=>Response.json(b,{status});
export async function POST(request:Request){
 const user=getIdentity();if(!isSuper(user))return json({error:'صلاحية المالك مطلوبة.'},403);
 let body:any;try{body=await request.json()}catch{return json({error:'ملف غير صالح.'},400)};
 const mapId=String(body.map_id||'auja');if(!env.DB.prepare('SELECT id FROM maps WHERE id=?').bind(mapId).first())return json({error:'الخريطة غير موجودة.'},404);
 const fc=body.collection;if(fc?.type!=='FeatureCollection'||!Array.isArray(fc.features)||fc.features.length>1000)return json({error:'يلزم ملف GeoJSON صالح، بحد أقصى 1000 عنصر.'},400);
 const statements=[];const now=new Date().toISOString();
 for(let i=0;i<fc.features.length;i++){
  const f=fc.features[i],p=f.properties||{},g=f.geometry;
  const kind=p.kind||(g?.type==='Point'?(p.category==='الموارد والتجهيزات'?'RESOURCE':'POINT'):g?.type==='LineString'?'LINE':'AREA');
  if(!validGeometry(g,kind))return json({error:`الشكل الجغرافي للعنصر ${i+1} غير صالح. لم يُستورد أي عنصر.`},400);
  const text=(v:any,max=300)=>typeof v==='string'?v.trim().slice(0,max):'';
  const name=text(p.name,180);if(!name)return json({error:`اسم العنصر ${i+1} مطلوب. لم يُستورد أي عنصر.`},400);
  const l=Number(p.likelihood),impact=Number(p.impact);const assessed=kind==='AREA'&&Number.isInteger(l)&&l>=1&&l<=5&&Number.isInteger(impact)&&impact>=1&&impact<=5;
  const score=assessed?l*impact:null;const risk=assessed?(score!>=15?'مرتفع':score!>=6?'متوسط':'منخفض'):text(p.risk_level)||({high:'مرتفع',medium:'متوسط',low:'منخفض'} as any)[p.risk]||'قيد التقييم';
  const metadata=validMetadata(p.metadata??defaultMetadata());if(!metadata)return json({error:`بيانات وصفية غير صالحة للعنصر ${i+1}.`},400);
  const id=crypto.randomUUID();statements.push(env.DB.prepare('INSERT INTO features(id,map_id,kind,name,category,subtype,risk_type,likelihood,impact,risk_score,risk_level,status,verification_status,source,notes,geometry,extra_data,visible,created_by,created_at,updated_at,metadata) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id,mapId,kind,name,text(p.category,100),text(p.subtype||p.siteType,100),text(p.risk_type||p.hazardType,100),assessed?l:null,assessed?impact:null,score,risk,text(p.status||p.roadStatus,80),text(p.verification_status||p.verification,50)||'يحتاج تحقق',text(p.source)||'استيراد GeoJSON',text(p.notes||p.description,4000),JSON.stringify(g),JSON.stringify(p),p.visible===false||p.visible===0?0:1,user!.email,now,now,JSON.stringify(metadata)));
 }
 statements.push(env.DB.prepare('INSERT INTO audit_logs(id,actor_email,action,entity_type,entity_id,new_value,created_at) VALUES(?,?,?,?,?,?,?)').bind(crypto.randomUUID(),user.email,'import_geojson','map',mapId,JSON.stringify({count:fc.features.length}),now));env.DB.batch(statements);return json({ok:true,count:fc.features.length});
}
