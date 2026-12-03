'use client';
import {useState} from 'react';
import type {State} from './model';
import ReviewPanel from './ReviewPanel';
import WorkerApprovals from './WorkerApprovals';
import './approval-queue-ui.css';

type Props={data:State;workspaceId:string;revision:number;admin:boolean;actor:string;actorId:string;focusRequestId?:string;onUpdated:(state:State,revision:number)=>void};
type Status='all'|'pending'|'accepted'|'declined';
export default function RequestsDashboard({data,admin,focusRequestId,...props}:Props){
 const [status,setStatus]=useState<Status>(admin&&!focusRequestId?'pending':'all');
 const [kind,setKind]=useState('all');
 const all=[...(data.workerRequests||[]),...(data.attendanceCorrections||[]),...(data.stockReconciliations||[])];
 const matches=(row:{status:string})=>status==='all'||row.status===status;
 const filtered={...data,workerRequests:(data.workerRequests||[]).filter(matches),attendanceCorrections:(data.attendanceCorrections||[]).filter(matches),stockReconciliations:(data.stockReconciliations||[]).filter(matches)};
 const count=(value:Status)=>value==='all'?all.length:all.filter(row=>row.status===value).length;
 return <section className="panel requests-dashboard approval-queue-ui" aria-label={admin?'Approval queue':'My requests'}>
  <div className="panel-head approval-queue-heading"><div><h2>{admin?'Approval queue':'My requests'}</h2><p>{count('pending')} pending · {admin?'Review requests from your team':'Track your submitted requests'}</p></div></div>
  <div className="approval-queue-filters"><label>Status<select value={status} onChange={e=>setStatus(e.target.value as Status)}>{(['pending','accepted','declined','all'] as const).map(value=><option key={value} value={value}>{({pending:'Pending',accepted:'Approved',declined:'Declined',all:'All requests'})[value]} ({count(value)})</option>)}</select></label><label>Request type<select value={kind} onChange={e=>setKind(e.target.value)}><option value="all">All types</option>{!!data.workerRequests?.length&&<option value="worker">Past worker requests</option>}<option value="attendance">Attendance corrections</option><option value="stock">Physical stock counts</option></select></label></div>
  <p className="approval-queue-note">{admin?'Requests you submit require another administrator’s approval.':'Only an administrator can approve a request. Pending submissions do not change official records.'}</p>
  <div className="approval-queue-list" role="region" aria-label="Approval request list" tabIndex={0}>
  {(data.workerRequests?.length??0)>0&&(kind==='all'||kind==='worker')&&<WorkerApprovals {...props} focusRequestId={focusRequestId} admin={admin} data={filtered}/>}
  {(kind==='all'||kind==='attendance')&&<ReviewPanel {...props} admin={admin} data={filtered} kind="attendance" showForm={false}/>}
  {(kind==='all'||kind==='stock')&&<ReviewPanel {...props} admin={admin} data={filtered} kind="stock" showForm={false}/>}
  </div>
 </section>;
}
