'use client';
import {useEffect,useRef,useState} from 'react';
import {readApiJson} from './api-client';

export default function ProfileEditor({kind,id,initialName,workspaceId,editable=true}:{kind:'worker'|'account';id:string;initialName:string;workspaceId:string;editable?:boolean}){
 const [name,setName]=useState(initialName),[photo,setPhoto]=useState<string|null>(null);
 const [saving,setSaving]=useState(false),[loading,setLoading]=useState(true),[loaded,setLoaded]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [preparing,setPreparing]=useState(false);
 const selection=useRef(0);
 useEffect(()=>{
  const controller=new AbortController();
  setLoading(true);setLoaded(false);setError('');setName(initialName);setPhoto(null);
  fetch('/api/profile?'+new URLSearchParams({kind,id}),{headers:{'x-workspace-id':workspaceId},signal:controller.signal,cache:'no-store'})
   .then(async response=>{const body=await readApiJson<{name?:string;photo?:string|null;error?:string}>(response);if(!response.ok)throw Error(body.error||'Profile unavailable');if(!controller.signal.aborted){setName(body.name||initialName);setPhoto(body.photo||null);setLoaded(true)}})
   .catch(cause=>{if(!controller.signal.aborted)setError(cause instanceof Error?cause.message:'Profile unavailable')})
   .finally(()=>{if(!controller.signal.aborted)setLoading(false)});
  return()=>controller.abort();
 },[kind,id,initialName,workspaceId]);
 async function choose(file:File|undefined){
  if(!file)return;
  const selected=++selection.current;
  if(!file.type.startsWith('image/')){setError('Choose an image from your device.');return}
  setPreparing(true);setError('');setMessage('');
  const url=URL.createObjectURL(file);
  try{
   const image=new Image();
   image.src=url;
   await image.decode();
   if(!image.naturalWidth||!image.naturalHeight)throw Error('Could not open this image.');
   const scale=Math.min(1,1024/Math.max(image.naturalWidth,image.naturalHeight));
   const canvas=document.createElement('canvas');
   canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
   canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
   const context=canvas.getContext('2d');
   if(!context)throw Error('Could not prepare the photo on this device.');
   context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);
   context.drawImage(image,0,0,canvas.width,canvas.height);
   const result=canvas.toDataURL('image/jpeg',.82);
   if(result.length>1_330_000)throw Error('The image could not be reduced enough. Try another photo.');
   if(selected===selection.current)setPhoto(result);
  }catch{if(selected===selection.current)setError('Could not open this image. Try a JPG, PNG or WebP photo.')}
  finally{URL.revokeObjectURL(url);if(selected===selection.current)setPreparing(false)}
 }
 async function save(event:React.FormEvent){
  event.preventDefault();setSaving(true);setError('');setMessage('');
  try{
   const response=await fetch('/api/profile',{method:'POST',headers:{'Content-Type':'application/json','x-workspace-id':workspaceId},body:JSON.stringify({kind,id,name,photo})});
   const body=await readApiJson<{name:string;photo:string|null;error?:string}>(response);
   if(!response.ok)throw Error(body.error||'Could not save profile.');
   setName(body.name);setPhoto(body.photo);setMessage('Profile saved.');
   window.dispatchEvent(new CustomEvent('hewers-profile-saved',{detail:{workspaceId,kind,id,name:body.name,photo:body.photo}}));
  }catch(cause){setError(cause instanceof Error?cause.message:'Could not save profile.')}finally{setSaving(false)}
 }
 return <form className="profile-editor" onSubmit={save}>
  <div className="profile-editor-heading">{photo?<img src={photo} alt="" className="profile-editor-photo"/>:<span className="profile-editor-placeholder" aria-hidden="true">{name.trim().slice(0,1).toUpperCase()||'?'}</span>}<strong>{name}</strong></div>
  {editable&&<><label>Profile name<input value={name} maxLength={120} required disabled={!loaded||saving} onChange={event=>setName(event.target.value)}/></label><label>Profile photo<input type="file" accept="image/*" disabled={!loaded||saving||preparing} onChange={event=>{void choose(event.target.files?.[0]);event.target.value=''}}/><small>Choose a photo. Hewers will resize it automatically.</small></label>{preparing&&<p role="status">Preparing photo…</p>}{photo&&<button type="button" className="text-btn" disabled={saving||preparing} onClick={()=>setPhoto(null)}>Remove photo</button>}<button className="btn" disabled={!loaded||saving||preparing}>{saving?'Saving…':'Save profile'}</button></>}
  {loading&&<p role="status">Loading profile…</p>}{message&&<div className="profile-saved-alert" role="alert"><strong>Profile saved successfully</strong><span>Your changes are ready to view.</span><button type="button" className="text-btn" onClick={()=>setMessage('')}>Dismiss</button></div>}{error&&<p className="error" role="alert">{error}</p>}
 </form>;
}
