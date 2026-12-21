'use client';
import {useState} from 'react';
import {Download,FileText,ChevronRight} from 'lucide-react';
import {googleRows} from './google-export';
import AttendancePhoto from './AttendancePhoto';
import {attendancePhotoLink} from './attendance-photo';
import {day,type State,type Attendance} from './model';
import {reportKinds,reportColumns as columns,reportDescriptions as descriptions,type ReportKind as Kind} from './report-layout';
export default function ReportsPanel({data,date,siteLabel,onDownload,workspaceId,attendanceOnly=false}:{attendanceOnly?:boolean;data:State;date:string;siteLabel:string;workspaceId:string;onDownload:(kind:Kind,attendance:Attendance[])=>void}){
 const kinds:Kind[]=attendanceOnly?['Attendance']:reportKinds;
 const [preview,setPreview]=useState<Kind>('Attendance'),[selected,setSelected]=useState<Kind[]>(['Attendance']);
 const [exporting,setExporting]=useState<Kind|null>(null),[exportError,setExportError]=useState('');
 const [searched,setSearched]=useState(false),[mobilePreview,setMobilePreview]=useState(false);
 const [weekly,setWeekly]=useState(false);
 const start=weekly?new Date(Date.parse(date+'T00:00:00Z')-6*86400000).toISOString().slice(0,10):date;
 const range=weekly?start+' to '+date:date;
 const attendance=data.attendance.filter(row=>{const d=day(row.timeIn);return d>=start&&d<=date});
 const recordById=new Map(attendance.map(row=>[row.id,row]));
 const reports=googleRows({...data,attendance},{includeNotes:true}),snapshotDate=day(new Date().toISOString());
 async function loadPhotos(){
  const photos:Record<string,string>=Object.create(null);
  const records=attendance.flatMap(row=>(['in','out'] as const).filter(event=>attendancePhotoLink(row,workspaceId,'',event)).map(event=>({row,event})));
  for(let index=0;index<records.length;index+=6){
   await Promise.all(records.slice(index,index+6).map(async ({row,event})=>{
    const query=new URLSearchParams({id:row.id,workspace:workspaceId,event});
    const result=await fetch('/api/attendance-photo?'+query,{cache:'no-store'});
    if(!result.ok)throw Error('Could not load attendance photos. Try exporting again.');
    const {photo}=await result.json() as {photo?:unknown};
    if(typeof photo!=='string')throw Error('An attendance photo is unavailable. Refresh the report and try again.');
    photos[event==='in'?row.id:'out:'+row.id]=photo;
   }));
  }
  return photos;
 }
 async function excel(kind:Kind){if(exporting)return;setExporting(kind);setExportError('');try{if('HewersDownloads' in window&&!('HewersExcel' in window))throw Error('Open Hewers in Chrome to download Excel, or update the Android app.');const {downloadReportExcel}=await import('./report-excel');await downloadReportExcel(kind,reports[kind],siteLabel,range,kind==='Attendance'?await loadPhotos():undefined)}catch(e){setExportError(e instanceof Error?e.message:'Unable to create Excel report')}finally{setExporting(null)}}
 return <div className={'reports-workspace'+(mobilePreview?' mobile-report-preview-open':'')}><label className="check-label"><input type="checkbox" checked={weekly} onChange={event=>setWeekly(event.target.checked)}/> Include the previous six days in attendance reports</label><section className="mobile-report-finder" aria-label="Find reports"><button className="btn" onClick={()=>{setSearched(true);setMobilePreview(false)}}>Find Record</button>
 <div className="panel mobile-report-results" aria-live="polite">
  <h2>{!searched?'Find reports':kinds.some(kind=>reports[kind].length>1)?'Available reports':'No records found'}</h2>
  <p>{!searched?'Choose a site and date, then tap Find Record.':kinds.some(kind=>reports[kind].length>1)?'Tap a report to preview it. Attendance Excel files include available check-in and checkout photos.':'Try another site or date.'}</p>
  {searched&&kinds.filter(kind=>reports[kind].length>1).map(kind=>
   <div className="mobile-report-row" key={kind}>
    <button type="button" className="mobile-report-link" aria-label={'Preview '+kind+' for '+siteLabel} onClick={()=>{setPreview(kind);setMobilePreview(true)}}>
     <strong>{kind}<ChevronRight size={17} aria-hidden="true"/></strong>
     <span>{siteLabel}</span>
     <span>{kind==='Attendance'?range:'Current records'}</span>
    </button>
    <button type="button" className="icon-btn" aria-label={'Download '+kind+' CSV'} onClick={()=>onDownload(kind,attendance)}><Download size={19}/><span>CSV</span></button>
    {kind==='Attendance'&&<button className="btn mobile-attendance-excel" type="button" disabled={!!exporting} aria-busy={!!exporting} onClick={()=>void excel(kind)}>
     <Download size={18} aria-hidden="true"/>{exporting?'Preparing Excel…':'Download Excel with photos'}
    </button>}
   </div>)}
 </div></section>{exportError&&<p className="error" role="alert">{exportError}</p>}<div className="report-grid">{kinds.map(kind=><section className="panel report-card" key={kind}><span className="report-icon"><FileText size={24}/></span><h2>{kind}</h2><p>{descriptions[kind]}</p><strong className="report-count">{reports[kind].length-1} {reports[kind].length===2?'record':'records'}</strong><div className="report-actions"><button className="btn secondary" onClick={()=>setPreview(kind)}>Preview</button><button className="btn" onClick={()=>onDownload(kind,attendance)}><Download size={16}/>CSV</button><button className="btn secondary" disabled={!!exporting} onClick={()=>void excel(kind)}>{exporting===kind?'Preparing...':'Excel (web)'}</button></div></section>)}</div><section className="panel print-section"><div><h2>Choose what to print</h2><p>Print selected reports or save them as a PDF. Attendance covers {range}.</p><div className="print-choices">{kinds.map(kind=><label key={kind}><input type="checkbox" checked={selected.includes(kind)} onChange={e=>setSelected(e.target.checked?[...selected,kind]:selected.filter(x=>x!==kind))}/>{kind}</label>)}</div></div><button className="btn" disabled={!selected.length} onClick={()=>window.print()}><FileText size={16}/>Print selected{selected.length?' ('+selected.length+')':''}</button></section><div className="report-preview-tabs" role="group" aria-label="Report preview">{kinds.map(kind=><button key={kind} aria-pressed={preview===kind} className={'btn '+(preview===kind?'':'secondary')} onClick={()=>setPreview(kind)}>{kind}</button>)}</div>{kinds.map(kind=>{
 const rows=reports[kind],indexes=columns[kind];
 return <section key={kind} className={'panel report-sheet '+(preview===kind?'report-visible ':'')+(selected.includes(kind)?'report-print':'')} aria-label={kind+' report preview'}><header><img src="/hewers-logo.svg" width={160} height={64} alt="Hewers Manpower Services"/><div><p className="eyebrow">HEWERS MANPOWER SERVICES</p><h2>{kind} report</h2><p>{siteLabel} · {kind==='Attendance'?range:'As of '+snapshotDate} · {rows.length-1} records</p><small>{descriptions[kind]}</small></div></header><div className="report-table-scroll"><table><thead><tr>{indexes.map(i=><th key={i} scope="col">{String(rows[0][i])}</th>)}{kind==='Attendance'&&<><th>Time-in photo</th><th>Time-out photo</th></>}</tr></thead><tbody>{rows.slice(1).map((row,n)=><tr key={String(row[0])||n}>{indexes.map(i=><td key={i}>{String(row[i]??'')||'—'}</td>)}{kind==='Attendance'&&recordById.has(String(row[0]))&&<><td><AttendancePhoto record={recordById.get(String(row[0]))!} workspaceId={workspaceId} size={64}/></td><td><AttendancePhoto record={recordById.get(String(row[0]))!} workspaceId={workspaceId} size={64} event="out"/></td></>}</tr>)}{rows.length===1&&<tr><td colSpan={indexes.length+(kind==='Attendance'?2:0)}>No records for this selection.</td></tr>}</tbody></table></div><p className="report-footnote">Times are in Philippine Time (UTC+8). {kind==='Attendance'?'Worked hours subtract the recorded unpaid break overlap. Undertime is missed scheduled work; open records remain pending. ':''}CSV downloads and the Excel Record details tab include identifiers and additional details.</p></section>;
 })}</div>;
}



