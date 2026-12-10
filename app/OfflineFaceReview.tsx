'use client';
import {retryOfflineFaceSync} from './offline-face-queue';

const stamp=new Intl.DateTimeFormat('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short'});

export default function OfflineFaceReview({scans}:{scans:{id:string;occurredAt:string;error:string}[]}){
 if(!scans.length)return null;
 return <details open>
  <summary>Offline scans that could not be saved · {scans.length} {scans.length===1?'scan':'scans'}</summary>
  <ul>{scans.map(scan=><li key={scan.id}>{stamp.format(new Date(scan.occurredAt))} PHT. {scan.error}</li>)}</ul>
 </details>;
}

export function OfflineSyncStatus({summary}:{summary:{queued:number;retryReason?:string;review:{id:string;occurredAt:string;error:string}[]}}){
 if(!summary.queued&&!summary.review.length)return null;
 return <section className="offline-sync-status" aria-label="Scans on this phone">
  {summary.queued>0&&<>
   <p role="status">{summary.queued} {summary.queued===1?'scan':'scans'} waiting to upload. Hewers retries automatically when the phone reconnects and the app is open.</p>
   {summary.retryReason&&<p role="status">{summary.retryReason}</p>}
   <button type="button" className="btn secondary" onClick={retryOfflineFaceSync}>Retry upload</button>
  </>}
  <OfflineFaceReview scans={summary.review}/>
 </section>;
}
