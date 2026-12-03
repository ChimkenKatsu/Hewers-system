import type {State} from './model';
import {readApiJson} from './api-client';
export async function archiveSelection(kind:'photo'|'material',ids:string[],workspaceId:string,revision:number,onSaved:(state:State,revision:number,id:string)=>void,send:typeof fetch=fetch){
 let nextRevision=revision;
 for(const id of ids){
  const response=await send('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json','x-workspace-id':workspaceId},body:JSON.stringify({action:kind+'-archive',payload:kind==='photo'?{photoId:id}:{materialId:id},revision:nextRevision})});
  const result=await readApiJson<{state:State;revision:number;error?:string}>(response);
  if(!response.ok)throw Error(result.error||'Unable to archive item');
  if(!result.state||!Number.isFinite(result.revision))throw Error('Invalid archive response. Check the archive before retrying.');
  nextRevision=result.revision;onSaved(result.state,nextRevision,id);
 }
}
