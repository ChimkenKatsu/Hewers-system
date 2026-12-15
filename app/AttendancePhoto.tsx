'use client';

import {useEffect,useId,useRef,useState} from 'react';
import {Maximize2,X} from 'lucide-react';
import {attendancePhotoLink,type AttendancePhotoEvent} from './attendance-photo';
import type {Attendance} from './model';
import './attendance-photo.css';

function PhotoPreview({source,label,onClose}:{source:string;label:string;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 const title=useId();
 const [unavailable,setUnavailable]=useState(false);
 useEffect(()=>{
  const element=dialog.current;
  if(!element||element.open)return;
  element.showModal();

 },[]);
 return <dialog className="attendance-photo-preview" ref={dialog} aria-labelledby={title}
  onClose={onClose} onClick={event=>{if(event.target===event.currentTarget)dialog.current?.close()}}>
  <div className="attendance-photo-preview-content">
   <header>
    <h2 id={title}>{label}</h2>
    <button type="button" autoFocus aria-label="Close photo" onClick={()=>dialog.current?.close()}>
     <X size={20} aria-hidden="true"/>
    </button>
   </header>
   {unavailable?<p role="status">This photo is no longer available.</p>:
    <img src={source} alt={label} onError={()=>setUnavailable(true)}/>}
  </div>
 </dialog>;
}

export default function AttendancePhoto({record,workspaceId,size=48,event='in'}:{record:Attendance;workspaceId:string;size?:number;event?:AttendancePhotoEvent}){
 const [open,setOpen]=useState(false);
 const source=attendancePhotoLink(record,workspaceId,'',event);
 if(!source)return null;
 const label=event==='out'?'Time Out photo':'Time In photo';
 return <>
  <button type="button" className="attendance-photo-thumbnail" onClick={()=>setOpen(true)} aria-label={'Enlarge '+label} aria-haspopup="dialog">
   <img loading="lazy" decoding="async" src={source} alt={label} width={size} height={size}/>
   <span aria-hidden="true"><Maximize2 size={12}/></span>
  </button>
  {open&&<PhotoPreview source={source} label={label} onClose={()=>setOpen(false)}/>}
 </>;
}

