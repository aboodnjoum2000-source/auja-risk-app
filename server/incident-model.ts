export const EVENT_TYPES=['إسعاف','حريق','إنقاذ','إخلاء','تدخل دفاع مدني آخر','إسعاف ودفاع مدني','اعتداء مستوطنين','اعتداء جيش'];
export const EVENT_AGENCIES=['الهلال الأحمر الفلسطيني','الدفاع المدني الفلسطيني','الهلال الأحمر والدفاع المدني','الارتباط العسكري','اللجنة الدولية للصليب الأحمر'];
export const TEAM_TYPES=['لم يتحدد بعد','متطوعون','طاقم على رأس عمله','متطوعون وطاقم على رأس عمله','لم تتدخل هذه الجهة'];
export const EVENT_STATUSES=['جديد','تم الإبلاغ','جارٍ التدخل','تم الإنجاز','ملغي','مغلق'];
export type IncidentInput={event_type:string;agency:string;description:string;latitude:number;longitude:number;status:string;ambulance_team:string;civil_defense_team:string;response_notes:string};
export type Incident=IncidentInput&{id:string;map_id:string;created_at:string;updated_at:string;deleted_at?:string|null};
export function validateIncident(b:any):IncidentInput|null {
 if(!b||typeof b!=='object'||Array.isArray(b))return null;
 if(!EVENT_TYPES.includes(b.event_type)||!EVENT_AGENCIES.includes(b.agency)||!EVENT_STATUSES.includes(b.status)||!TEAM_TYPES.includes(b.ambulance_team)||!TEAM_TYPES.includes(b.civil_defense_team))return null;
 if(typeof b.latitude!=='number'||!Number.isFinite(b.latitude)||Math.abs(b.latitude)>90||typeof b.longitude!=='number'||!Number.isFinite(b.longitude)||Math.abs(b.longitude)>180)return null;
 if(typeof b.description!=='string'||!b.description.trim()||b.description.length>4000||typeof b.response_notes!=='string'||b.response_notes.length>4000)return null;
 return {event_type:b.event_type,agency:b.agency,description:b.description.trim(),latitude:b.latitude,longitude:b.longitude,status:b.status,ambulance_team:b.ambulance_team,civil_defense_team:b.civil_defense_team,response_notes:b.response_notes.trim()};
}
export function incidentMessage(event:Incident|IncidentInput):string {
 return [`بلاغ حدث: ${event.event_type}`,`الجهة المطلوبة: ${event.agency}`,`الوصف: ${event.description}`,`الإحداثيات (خط العرض، خط الطول): ${event.latitude.toFixed(6)}, ${event.longitude.toFixed(6)}`,`الموقع: https://www.google.com/maps?q=${event.latitude},${event.longitude}`,`الحالة المسجلة: ${event.status}`,`فريق الإسعاف: ${event.ambulance_team}`,`فريق الدفاع المدني: ${event.civil_defense_team}`,event.response_notes?`ملاحظات التدخل: ${event.response_notes}`:'', 'created_at' in event?`وقت تسجيل البلاغ: ${new Date(event.created_at).toLocaleString('ar-PS',{timeZone:'Asia/Hebron'})}`:'', 'هذا بلاغ للمراجعة؛ استلامه وتحريك الطواقم يحتاجان تأكيد الجهة المستقبِلة.'].filter(Boolean).join('\n');
}

export const isIncidentActive=(i:Pick<Incident,'status'|'deleted_at'>)=>!i.deleted_at&&!['تم الإنجاز','ملغي','مغلق'].includes(i.status);
