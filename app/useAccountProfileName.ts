'use client';
import {useEffect,useState} from 'react';

export function useAccountProfileName(workspaceId:string,id:string,fallback:string){
 const [profile,setProfile]=useState<{workspaceId:string;id:string;name:string}|null>(null);
 useEffect(()=>{
  if(!workspaceId||!id)return;
  const controller=new AbortController();let updated=false;
  const saved=(event:Event)=>{const detail=(event as CustomEvent).detail;if(detail?.workspaceId===workspaceId&&detail.kind==='account'&&detail.id===id){updated=true;setProfile({workspaceId,id,name:detail.name})}};
  window.addEventListener('hewers-profile-saved',saved);
  fetch('/api/profile?'+new URLSearchParams({kind:'account',id}),{headers:{'x-workspace-id':workspaceId},signal:controller.signal,cache:'no-store'})
   .then(async response=>response.ok?await response.json() as {name?:unknown}:null)
   .then(data=>{if(!controller.signal.aborted&&!updated)setProfile({workspaceId,id,name:typeof data?.name==='string'?data.name:''})}).catch(()=>{});
  return()=>{controller.abort();window.removeEventListener('hewers-profile-saved',saved)};
 },[workspaceId,id]);
 return profile?.workspaceId===workspaceId&&profile.id===id&&profile.name.trim()?profile.name:fallback;
}
