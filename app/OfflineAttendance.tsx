'use client';
import {openShiftAt} from './shift-policy';
import {useEffect,useState} from 'react';
import {Clock3, CloudOff, Smartphone, UserRound} from 'lucide-react';
import type {State} from './model';
import type {Access} from './permissions';
import {readApiJson} from './api-client';
import {siteSchedule} from './shift-policy';
import {scannerActions} from './lunch-attendance';
import {useOfflineFaceSummary} from './offline-face-queue';
import {OfflineSyncStatus} from './OfflineFaceReview';
import './offline-attendance-ui.css';
export function useOfflineRoster(data:State,access:Access,connected:boolean){
 useEffect(()=>{const bridge=(window as any).HewersOffline;if(!bridge||!connected||!access.userId)return;
 bridge.postMessage(JSON.stringify({action:'roster',owner:access.owner,userId:access.userId,actor:access.email,role:access.role,reviewedIds:(data.offlineAttendance||[]).filter(r=>r.status!=='pending').map(r=>r.id),workers:data.workers.filter(w=>!w.archivedAt).map(w=>({id:w.id,name:w.name,siteId:w.siteId,site:data.sites.find(s=>s.id===w.siteId)?.name||'',schedule:siteSchedule(data,w.siteId),open:!!openShiftAt(data,w.id,new Date().toISOString(),'in')}))}));
 },[data,access,connected]);
}
export default function OfflineAttendance({data,access,workspaceId,revision,onUpdated}:{data:State;access:Access;workspaceId:string;revision:number;onUpdated:(s:State,r:number)=>void}){
 const deviceScans=useOfflineFaceSummary(workspaceId,access.userId);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 async function review(requestId:string,decision:string){if(busy)return;setBusy(true);setError('');try{const r=await fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json','x-workspace-id':workspaceId},body:JSON.stringify({action:'offline-attendance-review',payload:{requestId,decision},revision})});const b=await readApiJson<any>(r);if(!r.ok)throw Error(b.error);onUpdated(b.state,b.revision)}catch(e){setError(e instanceof Error?e.message:'Unable to review')}finally{setBusy(false)}}
 const entries=(data.offlineAttendance||[]).slice().sort((a,b)=>a.occurredAt.localeCompare(b.occurredAt));
 const pending=entries.filter(entry=>entry.status==='pending').length;
 return <section className="offline-ui" aria-labelledby="offline-ui-title">
  <header className="offline-ui-header"><div className="offline-ui-heading"><span className="offline-ui-icon"><CloudOff size={21}/></span><div><h2 id="offline-ui-title">Offline attendance</h2><p>Review attendance recorded without an internet connection.</p></div></div><span className="offline-ui-count">{pending} awaiting approval</span></header>
  <div className="offline-ui-intro"><div className="offline-ui-intro-copy"><Smartphone size={19}/><div><strong>Using the Android app?</strong><p>Verified face scans post when the app reconnects. Manual offline entries still need admin approval.</p></div></div><button className="btn secondary" onClick={()=>{const bridge=(window as any).HewersOffline;if(bridge)bridge.postMessage(JSON.stringify({action:'open'}));else setError('The offline log is available in the updated Hewers Android app.')}}>Open offline log</button></div>
  {error&&<div className="offline-ui-alert" role="alert">{error}</div>}
  <OfflineSyncStatus summary={deviceScans}/>
  <div className="offline-ui-list-heading"><h3>Synced entries</h3><span>{entries.length} total</span></div>
  {!entries.length&&<div className="offline-ui-empty"><CloudOff size={24}/><strong>No synced entries yet</strong><p>Entries will appear here after the Android app reconnects.</p></div>}
  <div className="offline-ui-list">{entries.map(r=><article className="offline-ui-card" key={r.id}>
   <div className="offline-ui-card-head"><span className="offline-ui-person"><UserRound size={18}/></span><div className="offline-ui-person-name"><h4>{data.workers.find(w=>w.id===r.workerId)?.name||'Worker'}</h4><span>{r.type==='out'?'Time Out':scannerActions[r.type]}</span></div><span className={'offline-ui-status '+r.status}>{r.status==='pending'?'Awaiting approval':r.status==='accepted'?(r.reviewedById==='system:offline-face-sync'?'Posted automatically':'Approved'):'Declined'}</span></div>
   <p className="offline-ui-time"><Clock3 size={15}/>{new Date(r.occurredAt).toLocaleString('en-PH',{timeZone:'Asia/Manila'})} PHT</p>
   <div className="offline-ui-detail"><span>{r.source==='face'?'Face matched · ':''}{r.reason}</span><small>Submitted by {r.createdBy}{r.reviewedBy?' · Reviewed by '+r.reviewedBy:''}</small></div>
   <p className="offline-ui-hint">Device schedule: {r.schedule.start}–{r.schedule.end}{r.schedule.breakStart?' · unpaid break '+r.schedule.breakStart+'–'+r.schedule.breakEnd:''}. Verify the time and attendance before approval.</p>
   {access.role==='administrator'&&r.status==='pending'&&<div className="offline-ui-actions"><button className="btn" disabled={busy||r.createdById===access.userId} onClick={()=>void review(r.id,'accepted')}>Approve</button><button className="btn secondary" disabled={busy} onClick={()=>void review(r.id,'declined')}>Decline</button>{r.createdById===access.userId&&<small>Another administrator must approve your entry.</small>}</div>}
  </article>)}</div>
 </section>;
}


