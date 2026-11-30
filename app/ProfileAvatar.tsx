'use client';
import {useEffect,useState} from 'react';

export default function ProfileAvatar({kind,id,name,workspaceId,className}:{kind:'worker'|'account';id:string;name:string;workspaceId:string;className:string}){
 const [photo,setPhoto]=useState<string|null>(null);
 useEffect(()=>{
  const controller=new AbortController();setPhoto(null);
  fetch('/api/profile?'+new URLSearchParams({kind,id}),{headers:{'x-workspace-id':workspaceId},signal:controller.signal})
   .then(async response=>response.ok?await response.json() as {photo?:unknown}:null)
   .then(data=>{if(!controller.signal.aborted)setPhoto(typeof data?.photo==='string'?data.photo:null)})
   .catch(()=>{});
  return()=>controller.abort();
 },[kind,id,workspaceId]);
 return photo?<img className={className} src={photo} alt=""/>:<span className={className} aria-hidden="true">{name.split(' ').map(part=>part[0]).slice(0,2).join('').toUpperCase()}</span>;
}
