// Symbols depend only on recorded classifications, never on a guessed name.
export type SymbolFeature = {kind:string; category?:string; subtype?:string; properties?:Record<string,any>};
export const FIELD_CONTEXT_TYPES = ["بؤرة استيطانية","مستوطنة","موقع عسكري ثابت منشور","حاجز ثابت","حاجز مؤقت","بوابة أو إغلاق طريق","منطقة وصول مقيّد","ملاحظة ميدانية أخرى"];
const paths = {
 medical:'<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
 hospital:'<path d="M5 21V5h14v16M9 21v-4h6v4M12 7v6M9 10h6"/>',
 pharmacy:'<path d="m8 16 8-8M5 19a5 5 0 0 1 0-7l7-7a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7 0Z"/>',
 ambulance:'<path d="M3 16V6h11v10M14 10h4l3 4v3h-3M3 17h3m4 0h4M8 8v5M5.5 10.5h5"/><circle cx="8" cy="17" r="2"/><circle cx="16" cy="17" r="2"/>',
 firstaid:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V3h8v4M12 11v6M9 14h6"/>',
 school:'<path d="m2 9 10-6 10 6M4 9v12h16V9M9 21v-6h6v6M8 10h.01M16 10h.01"/>',
 building:'<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h1m4 0h1M9 11h1m4 0h1M10 21v-6h4v6"/>',
 factory:'<path d="M3 21V9l6 3V8l6 4V5h5v16ZM7 17h1m4 0h1m4 0h1"/>',
 water:'<path d="M12 3s-7 8-7 12a7 7 0 0 0 14 0c0-4-7-12-7-12Z"/>',
 power:'<path d="m13 2-9 12h7l-1 8 10-12h-7z"/>',
 radio:'<path d="M12 12v9M8 21h8M8 7a6 6 0 0 0 0 8m8-8a6 6 0 0 1 0 8M5 4a10 10 0 0 0 0 14m14-14a10 10 0 0 1 0 14"/><circle cx="12" cy="10" r="1"/>',
 fuel:'<path d="M4 21V3h10v18M2 21h14M4 9h10m0 4h2a2 2 0 0 1 2 2v3a2 2 0 0 0 4 0V8l-4-4"/>',
 warehouse:'<path d="m3 8 9-5 9 5v13H3ZM7 21V11h10v10M7 15h10M7 18h10"/>',
 fire:'<path d="M12 2c1 6 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 4-7 0 4 2 4 2 4s3-3 0-9Z"/>',
 shelter:'<path d="m3 11 9-8 9 8M5 10v11h14V10M9 21v-7h6v7"/>',
 evacuation:'<path d="M3 21V3h9v18M16 8l5 4-5 4M9 12h12"/>',
 operations:'<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 22h8m-4-4v4M6 11h3l2-4 3 8 2-4h2"/>',
 settlement:'<path d="m2 11 6-5 6 5M4 10v10h8V10m2-3 3-3 5 5M16 9v11h5V9M7 20v-5h2v5"/>',
 police:'<path d="M12 2 3 6v7c0 5 9 9 9 9s9-4 9-9V6Z"/><path d="m12 6 1.5 3 3.5.5-2.5 2.5.5 3.5-3-1.5L9 16l.5-3.5L7 10l3.5-.5Z"/>',
 military:'<path d="M4 22V3m0 1h16l-4 5 4 5H4"/>',
 barrier:'<path d="M4 21V9m16 12V9M3 9h18v6H3ZM6 9l6 6m0-6 6 6"/>',
 restricted:'<path d="M8 3h8l5 5v8l-5 5H8l-5-5V8Z M7 12h10"/>',
 context:'<path d="m12 3 10 18H2ZM12 9v5m0 3h.01"/>',
 equipment:'<path d="M4 7h16v14H4ZM8 7V3h8v4M4 12h16m-10-2v4h4v-4"/>',
 unknown:'<path d="M12 22s8-8 8-14a8 8 0 0 0-16 0c0 6 8 14 8 14Z"/><path d="M10 7a2 2 0 0 1 4 0c0 2-2 2-2 4m0 3h.01"/>'
};
export type MapSymbol = {key:keyof typeof paths; label:string; color:string};
export function symbolSvg(key:MapSymbol['key']) { return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[key]}</svg>`; }
export function featureSymbol(f:SymbolFeature):MapSymbol {
 const type=f.subtype||f.properties?.siteType||f.properties?.resourceType||"";
 const text=type||f.category||"";
 const pick=(key:MapSymbol['key'],label:string,color:string):MapSymbol=>({key,label,color});
 if(f.kind==='FIELD')return pick('context','تحديث ميداني مؤقت','#a96319');
 if(/شرطة/.test(text)||/شرطة/.test(f.properties?.operator||''))return pick('police','شرطة','#355797');
 if(f.kind==='EVENT')return pick(/إسعاف/.test(text)?'ambulance':/حريق/.test(text)?'fire':'context',`حدث: ${text}`,'#c34813');
 if(/صيدلية/.test(text))return pick('pharmacy','صيدلية','#267c55');
 if(/مستشفى|مركز طبي|مركز صحي/.test(text))return pick('hospital','مستشفى / مركز طبي','#b83d4d');
 if(/عيادة|الإسعاف الأولي|الصحة/.test(text))return pick('medical','عيادة / إسعاف أولي','#b83d4d');
 if(/حقيبة|حقائب|معدات إسعاف/.test(text))return pick('firstaid','حقيبة / معدات إسعاف','#b83d4d');
 if(/نقطة إسعاف|نقاط الإسعاف/.test(text))return pick('ambulance','نقطة إسعاف وطوارئ','#b83d4d');
 if(/مدرسة/.test(text))return pick('school','مدرسة','#306aa6');
 if(/مصنع|صناعي/.test(text))return pick('factory','منشأة صناعية','#65717c');
 if(/مياه|بئر/.test(text))return pick('water','مياه','#247faa');
 if(/كهرباء|مولد/.test(text))return pick('power','كهرباء / مولد','#956415');
 if(/اتصال/.test(text))return pick('radio','اتصالات','#6c54a1');
 if(/وقود/.test(text))return pick('fuel','وقود','#956415');
 if(/مخزن/.test(text))return pick('warehouse','مخزن معدات','#a36627');
 if(/إطفاء|دفاع مدني|متطوعين|إنقاذ/.test(text))return pick('fire','دفاع مدني / إنقاذ','#b66a20');
 if(/إيواء|أمان/.test(text))return pick('shelter','أمان / إيواء','#267c55');
 if(/إخلاء/.test(text))return pick('evacuation','نقطة إخلاء','#267c55');
 if(/عمليات|تنسيق|استجابة|كوارث/.test(text))return pick('operations','عمليات / إدارة طوارئ','#6c54a1');
 if(/استيطان|مستوطنة|مستوطنات/.test(text))return pick('settlement','بؤرة / مستوطنة','#a94339');
 if(/عسكري|عسكرية/.test(text))return pick('military','موقع عسكري ثابت منشور','#a94339');
 if(/حاجز|بوابة|إغلاق|مغلق/.test(text))return pick('barrier','حاجز / إغلاق طريق','#a94339');
 if(/مقيّد/.test(text))return pick('restricted','وصول مقيّد','#a94339');
 if(f.category==='السياق الميداني')return pick('context','سياق ميداني','#a94339');
 if(/منشأة حكومية|مرفق عام|مركز مجتمعي|المرافق المجتمعية/.test(text))return pick('building','مرفق مجتمعي / حكومي','#306aa6');
 if(f.category==='الهلال الأحمر الفلسطيني')return pick('medical','الهلال الأحمر','#b83d4d');
 if(f.kind==='RESOURCE')return pick('equipment','مورد / تجهيز','#6c54a1');
 return pick('unknown','موقع غير مصنّف','#65717c');
}
