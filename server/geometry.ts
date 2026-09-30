function position(p:any){return Array.isArray(p)&&p.length>=2&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90}
function ring(r:any){return Array.isArray(r)&&r.length>=4&&r.length<=10000&&r.every(position)&&r[0][0]===r.at(-1)[0]&&r[0][1]===r.at(-1)[1]}
function polygon(p:any){return Array.isArray(p)&&p.length>0&&p.length<=100&&p.every(ring)}
export function validGeometry(g:any,kind:string){
  if(!g||typeof g!=='object')return false;
  if(kind==='POINT'||kind==='RESOURCE')return g.type==='Point'&&position(g.coordinates);
  if(kind==='LINE')return g.type==='LineString'&&Array.isArray(g.coordinates)&&g.coordinates.length>=2&&g.coordinates.length<=10000&&g.coordinates.every(position);
  if(kind==='AREA')return g.type==='Polygon'?polygon(g.coordinates):g.type==='MultiPolygon'&&Array.isArray(g.coordinates)&&g.coordinates.length>0&&g.coordinates.length<=100&&g.coordinates.every(polygon);
  return false;
}
