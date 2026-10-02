import {normalizeMetadata} from './core-model.ts';
export type AccessIdentity={email:string;role:string;map_scope?:string[]};
export const isSuper=(u:AccessIdentity|null)=>!!u&&['admin','super_admin'].includes(u.role);
export const isAdmin=(u:AccessIdentity|null)=>!!u&&['admin','super_admin','administrator'].includes(u.role);
export const canReview=(u:AccessIdentity|null)=>isAdmin(u)||u?.role==='reviewer';
export const canWrite=(u:AccessIdentity|null)=>isAdmin(u)||u?.role==='editor';
export function inScope(u:AccessIdentity|null,map:string){return !!u&&(isSuper(u)||(['partner','editor','reviewer','administrator'].includes(u.role)&&!!u.map_scope?.includes(map)))}
export function canReadRow(u:AccessIdentity|null,row:any){if(!u)return false;if(isSuper(u))return true;const m=normalizeMetadata(row.metadata);const scoped=inScope(u,row.map_id);if(m.sensitivity==='restricted')return scoped&&m.allowed_roles.includes(u.role)&&(u.role!=='partner'||m.data_status==='published'&&row.visible===1&&!row.deleted_at);if(m.sensitivity==='internal'||m.data_status!=='published'||row.visible!==1||row.deleted_at)return scoped&&['editor','reviewer','administrator'].includes(u.role)||scoped&&u.role==='partner'&&m.data_status==='published'&&!row.deleted_at&&row.visible===1;return true}
export function canEditRow(u:AccessIdentity|null,row:any){return canWrite(u)&&inScope(u,row.map_id)&&canReadRow(u,row)}
export function permissions(u:AccessIdentity|null){return {write:canWrite(u),review:canReview(u),administration:isAdmin(u),security:isSuper(u),field:canWrite(u),incidents:isSuper(u)}}
