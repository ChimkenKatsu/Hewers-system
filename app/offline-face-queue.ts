'use client';

import {useEffect,useState} from 'react';
import {readApiJson} from './api-client';
import {FACE_MODEL} from './face-math';
import {offlineSyncDisposition,offlineRetryMessage} from './offline-face-sync-result';
import type {MotionFrame} from './face-motion';
import type {ScannerAction} from './lunch-attendance';

import type {ScanLocation} from './scan-location';
type Capture={location?:ScanLocation;owner:string;userId:string;siteId:string;mode:ScannerAction;occurredAt:string;frames:MotionFrame[];photo?:string};
type StoredCapture={
 id:string;owner:string;userId:string;siteId:string;occurredAt:string;
 encrypted?:{key:CryptoKey;iv:Uint8Array<ArrayBuffer>;bytes:ArrayBuffer};
 error?:string;
 retryReason?:string;
};
const changed='hewers-offline-face-queue-changed';
const retry='hewers-offline-face-retry';
export const retryOfflineFaceSync=()=>window.dispatchEvent(new Event(retry));
let database:Promise<IDBDatabase>|undefined;
const syncs=new Map<string,Promise<void>>();

function open() {
 return database??=new Promise<IDBDatabase>((resolve,reject)=>{
  const request=indexedDB.open('hewers-offline-face',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('scans',{keyPath:'id'}).createIndex('account',['owner','userId']);
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
  request.onblocked=()=>reject(Error('Offline scan storage is busy.'));
 }).catch(error=>{database=undefined;throw error;});
}

async function run<T>(mode:IDBTransactionMode,operation:(store:IDBObjectStore)=>IDBRequest<T>){
 const db=await open();
 return new Promise<T>((resolve,reject)=>{
  const transaction=db.transaction('scans',mode);
  const request=operation(transaction.objectStore('scans'));
  transaction.oncomplete=()=>resolve(request.result);
  transaction.onabort=()=>reject(transaction.error||Error('Could not save the offline scan.'));
  transaction.onerror=()=>reject(transaction.error);
 });
}

const list=(owner:string,userId:string)=>run<StoredCapture[]>('readonly',store=>store.index('account').getAll([owner,userId]));
const notify=()=>window.dispatchEvent(new Event(changed));

export async function saveOfflineFace(capture:Capture){
 const {frames,mode,photo,location,...metadata}=capture;
 const encoder=new TextEncoder();
 const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,encoder.encode(JSON.stringify({frames,mode,photo,location})));
 await run('readwrite',store=>store.add({id:crypto.randomUUID(),...metadata,encrypted:{key,iv,bytes}}));
 notify();
}

async function flush(owner:string,userId:string,signal:AbortSignal,onUpload:()=>void){
 const scans=(await list(owner,userId)).sort((a,b)=>a.occurredAt.localeCompare(b.occurredAt));
 for(const scan of scans){
  if(signal.aborted||!navigator.onLine)return;
  if(!scan.encrypted)continue;
  let saved:Pick<Capture,'frames'|'mode'|'photo'|'location'>;
  try {
   const {key,iv,bytes}=scan.encrypted;
   const decoded=await crypto.subtle.decrypt({name:'AES-GCM',iv},key,bytes);
   saved=JSON.parse(new TextDecoder().decode(decoded));
  }catch{
   const {encrypted:_,retryReason:__,...metadata}=scan;
   await run('readwrite',store=>store.put({...metadata,error:'This phone could not open the saved scan. Ask an administrator to review the original attendance time.'}));
   notify();
   continue;
  }
  if(signal.aborted)return;
  const {frames,mode,photo,location}=saved;
  onUpload();
  const response=await fetch('/api/face',{
   method:'POST',headers:{'Content-Type':'application/json','x-workspace-id':owner},
   body:JSON.stringify({action:'kiosk-offline',id:scan.id,owner,userId,siteId:scan.siteId,occurredAt:scan.occurredAt,mode,model:FACE_MODEL,
    samples:frames.map(frame=>frame.descriptor),motion:{frames},location,photo}),
   signal:AbortSignal.any([signal,AbortSignal.timeout(15000)]),
  }).catch(()=>null);
  if(signal.aborted)return;
  if(!response){
   await run('readwrite',store=>store.put({...scan,retryReason:'Hewers could not connect. The phone will retry when it has a connection.'}));
   notify();
   return;
  }
  const body=await readApiJson<{queued?:boolean;code?:string;error?:string}>(response).catch(()=>null);
  const disposition=offlineSyncDisposition(response.status,body);
  if(disposition==='uploaded'){
   await run('readwrite',store=>store.delete(scan.id));
   window.dispatchEvent(new Event('hewers-attendance-posted'));
  }else if(disposition==='rejected'){
   const {encrypted:_,retryReason:__,...metadata}=scan;
   await run('readwrite',store=>store.put({...metadata,error:body?.error||'The face could not be matched.'}));
  }else{
   await run('readwrite',store=>store.put({...scan,retryReason:body?.code==='location-required'?body.error:offlineRetryMessage(response.status)}));
   notify();
   if(response.status!==400&&body?.code!=='location-required')return;
   continue;
  }
  notify();
 }
}

export function useOfflineFaceSync(owner:string,userId:string,enabled:boolean){
 const [uploading,setUploading]=useState(false);
 useEffect(()=>{
  setUploading(false);
  if(!owner||!userId||!enabled)return;
  const controller=new AbortController(),scope=JSON.stringify([owner,userId]);
  const sync=()=>{
   if(!navigator.onLine||syncs.has(scope)||controller.signal.aborted)return;
   const pending=flush(owner,userId,controller.signal,()=>{if(!controller.signal.aborted)setUploading(true)}).catch(()=>{}).finally(()=>{syncs.delete(scope);if(!controller.signal.aborted)setUploading(false)});
   syncs.set(scope,pending);
  };
  window.addEventListener('online',sync);
  window.addEventListener('focus',sync);
  window.addEventListener(retry,sync);
  const onVisible=()=>{if(!document.hidden)sync()};
  document.addEventListener('visibilitychange',onVisible);
  window.addEventListener(changed,sync);
  const interval=setInterval(sync,15000);
  sync();
  return()=>{
   controller.abort();
   clearInterval(interval);
   window.removeEventListener('online',sync);
   window.removeEventListener('focus',sync);
   window.removeEventListener(retry,sync);
   document.removeEventListener('visibilitychange',onVisible);
   window.removeEventListener(changed,sync);
  };
 },[owner,userId,enabled]);
 return uploading;
}

export function useOfflineFaceSummary(owner:string,userId:string){
 const [summary,setSummary]=useState({queued:0,retryReason:undefined as string|undefined,review:[] as {id:string;occurredAt:string;error:string}[]});
 useEffect(()=>{
  let active=true;
  const refresh=()=>void list(owner,userId).then(scans=>{
   if(active)setSummary({
    queued:scans.filter(scan=>scan.encrypted).length,
    retryReason:scans.find(scan=>scan.encrypted&&scan.retryReason)?.retryReason,
    review:scans.flatMap(({id,occurredAt,error})=>error?[{id,occurredAt,error}]:[]).sort((a,b)=>a.occurredAt.localeCompare(b.occurredAt)),
   });
  }).catch(()=>{});
  refresh();
  window.addEventListener(changed,refresh);
  return()=>{active=false;window.removeEventListener(changed,refresh);};
 },[owner,userId]);
 return summary;
}

