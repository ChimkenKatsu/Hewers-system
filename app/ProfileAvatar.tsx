'use client';
import {useEffect,useState} from 'react';

export default function ProfileAvatar({kind,id,name,workspaceId,className}:{kind:'worker'|'account';id:string;name:string;workspaceId:string;className:string}){
 const [photo,setPhoto]=useState<string|null>(null);
 useEffect(()=>{
  const controller=new AbortController();let updated=false;setPhoto(null);
  const saved=(event:Event)=>{const detail=(event as CustomEvent).detail;if(detail?.workspaceId===workspaceId&&detail.kind===kind&&detail.id===id){updated=true;setPhoto(typeof detail.photo==='string'?detail.photo:null)}};
  window.addEventListener('hewers-profile-saved',saved);
  fetch('/api/profile?'+new URLSearchParams({kind,id}),{headers:{'x-workspace-id':workspaceId},signal:controller.signal,cache:'no-store'})
   .then(async response=>response.ok?await response.json() as {photo?:unknown}:null)
   .then(data=>{if(!controller.signal.aborted&&!updated)setPhoto(typeof data?.photo==='string'?data.photo:null)})
   .catch(()=>{});
  return()=>{controller.abort();window.removeEventListener('hewers-profile-saved',saved)};
 },[kind,id,workspaceId]);
 return photo?<img className={className} src={photo} alt=""/>:<span className={className} aria-hidden="true">{name.split(' ').map(part=>part[0]).slice(0,2).join('').toUpperCase()}</span>;
}
