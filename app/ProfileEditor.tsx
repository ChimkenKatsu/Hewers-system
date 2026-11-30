'use client';
import {useEffect,useState} from 'react';
import {readApiJson} from './api-client';

export default function ProfileEditor({kind,id,initialName,workspaceId,editable=true}:{kind:'worker'|'account';id:string;initialName:string;workspaceId:string;editable?:boolean}){
 const [name,setName]=useState(initialName),[photo,setPhoto]=useState<string|null>(null);
 const [saving,setSaving]=useState(false),[loading,setLoading]=useState(true),[loaded,setLoaded]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 useEffect(()=>{
  const controller=new AbortController();
  setLoading(true);setLoaded(false);setError('');setName(initialName);setPhoto(null);
  fetch('/api/profile?'+new URLSearchParams({kind,id}),{headers:{'x-workspace-id':workspaceId},signal:controller.signal,cache:'no-store'})
   .then(async response=>{const body=await readApiJson<{name?:string;photo?:string|null;error?:string}>(response);if(!response.ok)throw Error(body.error||'Profile unavailable');if(!controller.signal.aborted){setName(body.name||initialName);setPhoto(body.photo||null);setLoaded(true)}})
   .catch(cause=>{if(!controller.signal.aborted)setError(cause instanceof Error?cause.message:'Profile unavailable')})
   .finally(()=>{if(!controller.signal.aborted)setLoading(false)});
  return()=>controller.abort();
 },[kind,id,initialName,workspaceId]);
 function choose(file:File|undefined){
  if(!file)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>1_000_000){setError('Choose a JPG, PNG or WebP photo under 1 MB.');return}
  const reader=new FileReader();reader.onload=()=>{if(typeof reader.result==='string'){setPhoto(reader.result);setError('');setMessage('')}};reader.onerror=()=>setError('Could not read this photo.');reader.readAsDataURL(file);
 }
 async function save(event:React.FormEvent){
  event.preventDefault();setSaving(true);setError('');setMessage('');
  try{
   const response=await fetch('/api/profile',{method:'POST',headers:{'Content-Type':'application/json','x-workspace-id':workspaceId},body:JSON.stringify({kind,id,name,photo})});
   const body=await readApiJson<{name:string;photo:string|null;error?:string}>(response);
   if(!response.ok)throw Error(body.error||'Could not save profile.');
   setName(body.name);setPhoto(body.photo);setMessage('Profile saved.');
  }catch(cause){setError(cause instanceof Error?cause.message:'Could not save profile.')}finally{setSaving(false)}
 }
 return <form className="profile-editor" onSubmit={save}>
  <div className="profile-editor-heading">{photo?<img src={photo} alt="" className="profile-editor-photo"/>:<span className="profile-editor-placeholder" aria-hidden="true">{name.trim().slice(0,1).toUpperCase()||'?'}</span>}<strong>{name}</strong></div>
  {editable&&<><label>Profile name<input value={name} maxLength={120} required disabled={!loaded||saving} onChange={event=>setName(event.target.value)}/></label><label>Profile photo<input type="file" accept="image/jpeg,image/png,image/webp" disabled={!loaded||saving} onChange={event=>choose(event.target.files?.[0])}/><small>JPG, PNG or WebP · up to 1 MB</small></label>{photo&&<button type="button" className="text-btn" disabled={saving} onClick={()=>setPhoto(null)}>Remove photo</button>}<button className="btn" disabled={!loaded||saving}>{saving?'Saving…':'Save profile'}</button></>}
  {loading&&<p role="status">Loading profile…</p>}{message&&<p role="status">{message}</p>}{error&&<p className="error" role="alert">{error}</p>}
 </form>;
}
