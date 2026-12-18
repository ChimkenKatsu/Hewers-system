'use client';
import {locationGranted,hasLocationGrant} from './LocationPrompt';
import {openFaceCamera} from './face-client';

import {useEffect, useRef, useState} from 'react';
import {ArrowLeft,CheckCircle2,CloudOff,ScanFace,TriangleAlert} from 'lucide-react';
import {readApiJson} from './api-client';
import {attendanceGate} from './auto-enrollment';
import {captureSequence, inspectCapture, loadFaceEngine} from './face-client';
import {FACE_MODEL} from './face-math';
import type {MotionAction} from './face-motion';
import {locateScan,stampScan,lookupAddress} from './scan-location';
import {scannerActions, type ScannerAction} from './lunch-attendance';
import {saveOfflineFace,useOfflineFaceSummary} from './offline-face-queue';
import {OfflineSyncStatus} from './OfflineFaceReview';

type Challenge = {challenge:string; motion:{token:string;actions:MotionAction[]}};
type ScanResult = {workerName:string;timeIn?:string;alreadyCheckedIn?:boolean;recordedAt?:string;alreadyRecorded?:boolean};
type ScannerFeedback={newEntry?:boolean;kind:'matched'|'saved'|'retry'|'unrecognized';text:string;worker?:string;title?:string};
const time = new Intl.DateTimeFormat('en-PH',{timeZone:'Asia/Manila',hour:'numeric',minute:'2-digit'});
const readyMessage = 'Look straight at the camera and hold still.';
const stableFaceHoldMs = 400;

class ScanConnectionError extends Error {}
const scanRejectionTitles:Record<string,string>={
 mismatch:'Worker not recognized',
 ambiguous:'Possible duplicate face enrollment',
 'site-no-workers':'No workers registered at this site',
 'worker-other-site':'Worker is registered at another site',
};
class UnrecognizedWorkerError extends Error {
 constructor(message:string,readonly title:string){super(message)}
}

export default function FaceCheckIn({workspaceId, userId, siteId, siteName, onBack, onEnroll, onRegister}: {workspaceId:string;userId:string;siteId:string;siteName:string;onBack?:()=>void;onEnroll?:()=>void;onRegister?:()=>void}){
 const [locationReady,setLocationReady]=useState(false);
 const [locating,setLocating]=useState(false);
 const [locationError,setLocationError]=useState('');
 async function requestLocation(){
  setLocating(true);
  setLocationError('');
  try{await locateScan();locationGranted();setLocationReady(true)}
  catch(error){setLocationError(error instanceof Error?error.message:'Turn on Location and try again.')}
  finally{setLocating(false)}
 }
 useEffect(()=>{
  let cancelled=false;
  const ready=()=>setLocationReady(true);
  window.addEventListener('hewers-location-ready',ready);
  if(hasLocationGrant())ready();
  else if(siteId && navigator.permissions?.query)
   navigator.permissions.query({name:'geolocation'}).then(permission=>{
    if(!cancelled&&permission.state==='granted')setLocationReady(true);
   }).catch(()=>{ /* WebViews may only support a direct request. */ });
  return()=>{cancelled=true;window.removeEventListener('hewers-location-ready',ready)};
 },[siteId]);
 const offline=useOfflineFaceSummary(workspaceId,userId);
 const video=useRef<HTMLVideoElement>(null);
 const recognitionDialog=useRef<HTMLDialogElement>(null);
 const activeMode=useRef<ScannerAction>('in');
 const [mode,setMode]=useState<ScannerAction>('in');
 const [scanning,setScanning]=useState(false);
 const [paused,setPaused]=useState(false);
 const [visible,setVisible]=useState(false);
 const [preview,setPreview]=useState(false);
 const [message,setMessage]=useState('Starting camera…');
 const [result,setResult]=useState<ScannerFeedback|null>(null);
 const [cameraError,setCameraError]=useState('');
 const restartScan=useRef<(()=>void)|null>(null);
 const [retry,setRetry]=useState(0);

 useEffect(()=>{
  const dialog=recognitionDialog.current;
  if(!dialog)return;
  if(result?.kind==='unrecognized'&&!paused&&visible&&!dialog.open)dialog.showModal();
  else if((result?.kind!=='unrecognized'||paused||!visible)&&dialog.open)dialog.close();
 },[result,paused,visible]);

 useEffect(()=>{
  const update=()=>setVisible(!document.hidden);
  update();
  document.addEventListener('visibilitychange',update);
  return()=>document.removeEventListener('visibilitychange',update);
 },[]);

 useEffect(()=>{
  const player=video.current;
  if(!locationReady||!siteId||!visible||paused||!player)return;
  const controller=new AbortController();
  let stream:MediaStream|undefined;
  let timer:ReturnType<typeof setTimeout>;
  let permissionHint:ReturnType<typeof setTimeout>;
  const gate=attendanceGate(stableFaceHoldMs);
  let gateMode=activeMode.current;
  restartScan.current=()=>{
   gate.reset();
   setResult(null);
   setMessage(readyMessage);
  };
  const alive=()=>!controller.signal.aborted&&!document.hidden&&stream?.active===true;
  const stop=()=>{
   controller.abort();
   clearTimeout(timer);
   clearTimeout(permissionHint);
   stream?.getTracks().forEach(track=>track.stop());
   if(player.srcObject===stream)player.srcObject=null;
  };

  async function post<T>(body:Record<string,unknown>){
   if(!navigator.onLine)throw new ScanConnectionError();
   const response=await fetch('/api/face',{
    method:'POST',headers:{'Content-Type':'application/json','x-workspace-id':workspaceId},
    body:JSON.stringify({...body,siteId}),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(6000)]),
   }).catch(error=>{
    if(controller.signal.aborted)throw error;
    throw new ScanConnectionError('Attendance server unavailable.');
   });
   if(response.status>=502&&response.status<=504)throw new ScanConnectionError('Attendance server unavailable.');
   const data=await readApiJson<T & {error?:string;code?:string}>(response);
   if(response.status===422&&data.code&&Object.hasOwn(scanRejectionTitles,data.code)){
    throw new UnrecognizedWorkerError(data.error||'The scan could not be matched.',scanRejectionTitles[data.code]);
   }
   if(!response.ok)throw Error(data.error||'Unable to record attendance. Ask the site operator for help.');
   return data;
  }

  async function scan(action:ScannerAction){
   setMessage('Getting location for the attendance photo...');
   const location=await locateScan().catch(error=>{
    if(!controller.signal.aborted){
     setLocationError(error.message);
     setLocationReady(false);
     setPreview(false);
     setResult(null);
     setScanning(false);
    }
    return null;
   });
   if(!location)return;
   if(!alive())return;
   const started=Date.now();
   const needsPhoto=action!=='lunch-out'&&action!=='lunch-in';
   const address=needsPhoto?lookupAddress(location,workspaceId):undefined;
   const challengeRequest=post<Challenge>({action:'kiosk-challenge',mode:action}).then(value=>({value}),error=>({error}));
   const {frames,samples,photo:raw}=await captureSequence(player!,[],started,setMessage,alive,true);
   if(!alive())return;
   const captured=started+frames[frames.length-1].elapsed;
   const occurredAt=new Date(captured).toISOString();
   const photo=needsPhoto?await stampScan(raw,location,captured,scannerActions[action],siteName,await address!):undefined;
   if(!alive())return;
   const pairedFrames=frames.map(frame=>({...frame,elapsed:frame.elapsed-frames[0].elapsed}));
   try{
    const response=await challengeRequest;
    if('error' in response)throw response.error;
    const {challenge,motion}=response.value;
    if(motion.actions.length)throw Error('The scanner requires an updated capture mode.');
    if(!alive())return;
    setMessage('Matching face · '+scannerActions[action]+'…');
    const entry=await post<ScanResult>({action:'kiosk-submit',mode:action,challenge,model:FACE_MODEL,samples,location,photo,motion:{token:motion.token,frames:pairedFrames}});
    const recordedAt=entry.recordedAt??entry.timeIn;
    if(recordedAt)window.dispatchEvent(new Event('hewers-attendance-posted'));
    if(alive()&&recordedAt)setResult({kind:'matched',newEntry:!entry.alreadyRecorded&&!entry.alreadyCheckedIn,worker:entry.workerName,text:scannerActions[action]+(entry.alreadyRecorded||entry.alreadyCheckedIn?' already recorded':' recorded')+' · '+time.format(new Date(recordedAt))});
   }catch(error){
    if(!(error instanceof ScanConnectionError)||!alive())throw error;
    await saveOfflineFace({owner:workspaceId,userId,siteId,mode:action,occurredAt,frames:pairedFrames,location,photo});
    if(alive())setResult({kind:'saved',text:'Hewers will match and post this scan when the connection returns.'});
   }
  }

  async function inspect(){
   if(!alive())return;
   if(recognitionDialog.current?.open){timer=setTimeout(()=>void inspect(),250);return;}
   const hint=await inspectCapture(player!);
   if(!alive())return;
   if(gateMode!==activeMode.current){
    gateMode=activeMode.current;
    gate.changeAction();
   }
   const next=gate.check(hint.ready,hint.reason==='no-face',performance.now());
   if(next){
    setMessage(next.seconds?'Hold still · '+scannerActions[gateMode]+' will record automatically…':hint.ready?readyMessage:hint.message);
    if(next.capture){
     let failed=false;
     setResult(null);
     setScanning(true);
     try{await scan(gateMode)}catch(error){
      failed=true;
      if(alive())setResult({kind:error instanceof UnrecognizedWorkerError?'unrecognized':'retry',text:error instanceof Error?error.message:'Unable to record attendance.',title:error instanceof UnrecognizedWorkerError?error.title:undefined});
     }finally{
      if(!controller.signal.aborted)setScanning(false);
     }
     if(alive())setMessage(failed?'Tap Retry scan or step out of view briefly.':'Step away from the camera before the next scan.');
    }
   }
   if(alive())timer=setTimeout(()=>void inspect(),hint.ready&&next&&!next.capture?100:150);
  }

  async function start(){
   setPreview(false);
   setScanning(false);
   setCameraError('');
   setResult(null);
   setMessage('Starting camera…');
   try{
    if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)throw Error('Open Hewers over HTTPS to use the camera.');
    const engine=loadFaceEngine();
    // Camera permission can take longer than model loading. Observe a rejection
    // immediately, then surface it through the existing camera error handler.
    void engine.catch(()=>{});
    permissionHint=setTimeout(()=>setMessage('Check your browser’s camera permission prompt.'),3500);
    stream=await openFaceCamera();
    clearTimeout(permissionHint);
    if(!alive()){stream.getTracks().forEach(track=>track.stop());return;}
    stream.getVideoTracks()[0]?.addEventListener('ended',()=>{
     if(!controller.signal.aborted){setPreview(false);setCameraError('Camera disconnected. Reconnect it, then retry.');stop();}
    },{once:true});
    player!.srcObject=stream;
    await player!.play();
    if(!alive())return;
    setPreview(true);
    setMessage('Loading face recognition…');
    await engine;
    if(alive())void inspect();
   }catch(error){
    if(controller.signal.aborted)return;
    setPreview(false);
    setCameraError(error instanceof DOMException&&error.name==='NotAllowedError'
     ?'Allow camera access in your browser or device settings, then retry.'
     :error instanceof Error?error.message:'Unable to start the camera.');
    stop();
   }
  }
  void start();
  return ()=>{restartScan.current=null;stop()};
 },[workspaceId,userId,siteId,visible,paused,retry,locationReady]);

 const active=!!siteId&&visible&&!paused;
 const hasPreview=active&&preview;
 const status=!siteId?'Select a site above to start the camera.'
  :paused?'Camera paused.':!visible?'Camera waits for the check-in screen to be visible.'
  :cameraError?cameraError:message;
 if(siteId&&!locationReady)return <section className="panel scan-permission" aria-labelledby="location-title">
  {onBack&&<button type="button" className="text-btn" onClick={onBack}><ArrowLeft size={16}/> Attendance</button>}
  <strong>{siteName}</strong>
  <h2 id="location-title">Allow location for attendance</h2>
  <p>Hewers stamps your time and location on attendance photos. Online, it sends GPS coordinates to Photon for a nearby address. Offline, it shows the city.</p>
  <div role="status">{locationError&&<div className="location-help">
   <strong>{locationError}</strong>
   {locationError.startsWith('Allow location')&&<p>On Android, open Settings → Apps → Hewers → Permissions → Location. Choose “Allow only while using the app”. In Chrome, open the site settings and allow Location. If Hewers has no Location option, update the app or use Chrome.</p>}
  </div>}</div>
  <button type="button" className="btn" disabled={locating} onClick={requestLocation}>{locating?'Finding location…':locationError?'Retry location':'Allow location'}</button>
  <OfflineSyncStatus summary={offline}/>
 </section>;
 return <section className="panel face-camera kiosk-scan">
  <dialog ref={recognitionDialog} className="face-alert" aria-labelledby="scan-unrecognized-title" aria-describedby="scan-unrecognized-message" onClose={()=>setResult(current=>current?.kind==='unrecognized'?{...current,kind:'retry'}:current)}>
   <TriangleAlert className="scan-warning-icon" size={44} aria-hidden="true"/>
   <h2 id="scan-unrecognized-title">{result?.title||'Worker not recognized'}</h2>
   <p id="scan-unrecognized-message">{result?.kind==='unrecognized'?result.text:''}</p>
   {onEnroll&&result?.title===scanRejectionTitles.mismatch&&<p>Check the selected site. If the worker is already registered there, use Enroll face to check their enrollment.</p>}
   {onEnroll&&result?.title===scanRejectionTitles.mismatch&&<button className="btn" onClick={onEnroll}>Enroll face</button>}
   {onRegister&&(result?.title===scanRejectionTitles.mismatch||result?.title===scanRejectionTitles['site-no-workers'])&&<button className={onEnroll?'text-btn':'btn'} onClick={onRegister}>Register New Worker</button>}
   <button className="btn" onClick={()=>{recognitionDialog.current?.close();restartScan.current?.()}}>Retry scan</button>
   <button className={onEnroll||onRegister?'text-btn':'btn'} onClick={()=>recognitionDialog.current?.close()}>Return to scanner</button>
  </dialog>
  <div className="camera-stage" data-preview={hasPreview?'live':siteId?'waiting':'select-site'} data-camera-error={!!cameraError&&!paused||undefined}>
   <video ref={video} muted playsInline disablePictureInPicture aria-label="Live check-in camera" aria-hidden={!hasPreview}/>
   {siteId&&!cameraError&&<div className="face-guide" aria-hidden="true"/>}
   {!hasPreview&&(cameraError&&!paused?<div className="camera-recovery"><TriangleAlert size={32} aria-hidden="true"/><h3>Camera unavailable</h3><p>{cameraError}</p><button className="btn" onClick={()=>setRetry(value=>value+1)}>Retry camera</button></div>:<div className="camera-placeholder" aria-hidden="true"><ScanFace size={42}/></div>)}
   <div className="kiosk-top-overlay">
    <div className="kiosk-heading-row">
     {onBack&&<button className="text-btn kiosk-back" onClick={onBack}><ArrowLeft size={16}/>Attendance</button>}
     {siteId&&siteName&&<strong className="kiosk-site-name">{siteName}</strong>}
    </div>
    <h2 id="hands-free-check-in-heading" tabIndex={-1}>Hands-free attendance</h2>
    {siteId&&<label className="select-wrap">Action
     <select value={mode} disabled={active&&scanning} onChange={event=>{
      const action=event.target.value as ScannerAction;
      if(result?.kind==='retry')restartScan.current?.();
      activeMode.current=action;
      setMode(action);
      setResult(null);
     }}>
      {(['in','lunch-out','lunch-in','out','morning-out'] as const).map(action=><option key={action} value={action}>{scannerActions[action]}</option>)}
     </select>
    </label>}
    <small className="scan-notice">{({
     in:'Start the morning or a new shift',
     'lunch-out':'Leaving for lunch · Returning this afternoon',
     'lunch-in':'Back from lunch · Start afternoon duty',
     out:'End afternoon duty or finish your shift',
     'morning-out':'Finish for the day · No afternoon duty'
    })[mode]}</small>
   </div>
   <div className="kiosk-feedback"><div role="status">
    {active&&result?.kind==='matched'&&<p className="kiosk-success-title">{result.newEntry?'Attendance saved':'Already recorded'}</p>}
    {active&&result&&result.kind!=='unrecognized'&&<div className={'kiosk-result '+result.kind}>
     {result.kind==='matched'?<CheckCircle2 className={result.newEntry?"attendance-confirmed":undefined} aria-hidden="true"/>:result.kind==='saved'?<CloudOff aria-hidden="true"/>:<TriangleAlert aria-hidden="true"/>}
     <div><strong>{result.kind==='matched'?result.worker:result.kind==='saved'?'Saved offline':'Scan needs attention'}</strong><span>{result.text}</span></div>
    </div>}
    {active&&result?.kind==='retry'&&!scanning&&<button className="btn" onClick={()=>restartScan.current?.()}>Retry scan</button>}
    <p className="kiosk-status">{status}</p></div>
    {!!siteId&&(!cameraError||paused)&&<button className="btn secondary scanner-control" onClick={()=>setPaused(value=>!value)}>{paused?'Resume camera':'Pause camera'}</button>}
   </div>
  </div>
  <OfflineSyncStatus summary={offline}/>
 </section>;
}






