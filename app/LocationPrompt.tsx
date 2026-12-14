'use client';
import {useEffect,useRef,useState} from 'react';
import {MapPin} from 'lucide-react';
import {locateScan} from './scan-location';

let grantedThisSession=false;
export function locationGranted(){
 grantedThisSession=true;
 window.dispatchEvent(new Event('hewers-location-ready'));
}
export function hasLocationGrant(){return grantedThisSession}

export default function LocationPrompt(){
 const ref=useRef<HTMLDialogElement>(null);
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 useEffect(()=>{
  const dialog=ref.current!;
  let disposed=false;
  async function check(){
   if(grantedThisSession)return;
   try{
    const permission=await navigator.permissions.query({name:'geolocation'});
    if(disposed)return;
    if(permission.state==='granted'){
     try{await locateScan();if(!disposed)locationGranted();return}
     catch(e){if(disposed)return;setError(e instanceof Error?e.message:'Turn on Location and retry.')}
    }
    if(permission.state==='denied')setError('Location access is blocked.');
   }catch{ /* Some Android WebViews only support direct requests. */ }
   if(!disposed&&!dialog.open)dialog.showModal();
  }
  void check();
  return()=>{disposed=true;dialog.close()};
 },[]);
 async function request(){
  setBusy(true);
  try{
   await locateScan();
   locationGranted();
   ref.current?.close();
  }catch(e){setError(e instanceof Error?e.message:'Turn on Location and retry.')}
  finally{setBusy(false)}
 }
 return <dialog ref={ref} className="attendance-location" aria-labelledby="location-heading">
  <MapPin size={26} aria-hidden="true"/>
  <h2 id="location-heading">Allow location for attendance?</h2>
  <p>Hewers needs your location for time-in and time-out photos. Online, it sends GPS coordinates to Photon for a nearby address. Offline, photos show the city and barangay where mapped.</p>
  <div role="status">{error&&<div className="location-instructions">
   <strong>{error}</strong>
   {/blocked|Allow location/.test(error)&&<p>On Android, open Settings → Apps → Hewers → Permissions → Location. Allow access while using the app. In Chrome, allow Location in the site settings.</p>}
  </div>}</div>
  <button type="button" className="btn" disabled={busy} onClick={request}>{busy?'Finding location…':error?'Retry location':'Allow location'}</button>
  <button type="button" className="text-btn" onClick={()=>ref.current?.close()}>Not now</button>
 </dialog>;
}
