'use client';
import {useEffect,useRef,useState} from 'react';
import {Bell, Building2, Clock3} from 'lucide-react';
import type {State,Site} from './model';
import {readApiJson} from './api-client';
import './site-shift-settings.css';

function ShiftRow({site,workspaceId,revision,onUpdated}:{site:Site;workspaceId:string;revision:number;onUpdated:(state:State,revision:number)=>void}){
 const [schedule,setSchedule]=useState(site.schedule||{start:'08:00',end:'17:00',breakStart:'',breakEnd:''});
 const [time,setTime]=useState(site.remindersDisabled?'':site.shiftEnd||site.schedule?.end||'17:00');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const lock=useRef(false);
 useEffect(()=>{setSchedule(site.schedule||{start:'08:00',end:'17:00',breakStart:'',breakEnd:''});setTime(site.remindersDisabled?'':site.shiftEnd||site.schedule?.end||'17:00')},[site.schedule?.start,site.schedule?.end,site.schedule?.breakStart,site.schedule?.breakEnd,site.shiftEnd,site.remindersDisabled]);
 async function save(action:string,payload:unknown){if(lock.current)return;lock.current=true;setBusy(true);setError('');setMessage('');try{const r=await fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json','x-workspace-id':workspaceId},body:JSON.stringify({action,payload,revision})});const b=await readApiJson<{state:State;revision:number;error?:string}>(r);if(!r.ok)throw Error(b.error||'Could not save settings');onUpdated(b.state,b.revision);setMessage(action==='site-schedule'?'Work schedule saved. New check-ins will use this schedule.':'Reminder settings saved.');}catch(e){setError((e instanceof Error?e.message:'Could not save')+' Refresh before retrying.');}finally{lock.current=false;setBusy(false)}}
 const input=(key:'start'|'end'|'breakStart'|'breakEnd',label:string,required=false)=><label className="site-shift-field"><span>{label}</span><input type="time" required={required} value={schedule[key]||''} disabled={busy} onChange={e=>setSchedule({...schedule,[key]:e.target.value})}/></label>;
 return <article className="site-shift-card">
  <div className="site-shift-card-head"><span className="site-shift-icon"><Building2 size={18}/></span><div><span className="site-shift-kicker">CONSTRUCTION SITE</span><h3>{site.name}</h3></div><span className="site-shift-zone">Philippine time</span></div>
  <div className="site-shift-sections">
   <form className="site-shift-section" onSubmit={e=>{e.preventDefault();void save('site-schedule',{siteId:site.id,schedule})}}>
    <div className="site-shift-section-title"><Clock3 size={18}/><div><h4>Work schedule</h4><p>Used for attendance calculations.</p></div></div>
    <div className="site-shift-fields">{input('start','Shift start',true)}{input('end','Shift end',true)}</div>
    <details className="site-shift-break" open={!!(site.schedule?.breakStart||site.schedule?.breakEnd)||undefined}><summary>Optional unpaid break</summary><div className="site-shift-fields">{input('breakStart','Break starts')}{input('breakEnd','Break ends')}</div></details>
    <button className="btn secondary" disabled={busy}>Save schedule</button>
   </form>
   <form className="site-shift-section site-shift-reminder" onSubmit={e=>{e.preventDefault();void save('site-shift-settings',{siteId:site.id,shiftEnd:time})}}>
    <div className="site-shift-section-title"><Bell size={18}/><div><h4>Missing time-out reminder</h4><p>Get a reminder when a worker has not timed out.</p></div></div>
    <label className="site-shift-field"><span>Reminder time</span><input type="time" value={time} disabled={busy} onChange={e=>setTime(e.target.value)}/><small>Leave blank and save to turn reminders off.</small></label>
    <div className="site-shift-actions"><button className="btn secondary" disabled={busy}>Save reminder</button><button className="site-shift-link" type="button" disabled={busy} onClick={()=>void save('site-shift-settings',{siteId:site.id,shiftEnd:site.schedule?.end||'17:00',useSchedule:true})}>Use saved shift end</button></div>
   </form>
  </div>
  {message&&<p className="site-shift-success" role="status">{message}</p>}{error&&<p className="error site-shift-error" role="alert">{error}</p>}
 </article>;
}
export default function SiteShiftSettings(props:{data:State;workspaceId:string;revision:number;onUpdated:(state:State,revision:number)=>void}){return <section className="panel shift-settings"><div className="panel-head"><div><h2>Work schedules and reminders</h2><p>Set a schedule and time-out reminder for each site. All times are in Philippine time.</p></div></div><div className="site-shift-list">{props.data.sites.map(site=><ShiftRow key={site.id} site={site} {...props}/>)}</div><p className="site-shift-note">Schedules apply to new attendance records; existing records keep their saved schedules. Reminders don’t prevent workers from timing in or out. Overnight schedules are not supported.</p></section>}
