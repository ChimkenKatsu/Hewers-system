'use client';
import {createPortal} from 'react-dom';
import {useRef} from 'react';
import {Activity,ChevronRight,Clock,CloudOff,FileText,Grid2X2,ScanFace,X} from 'lucide-react';

const details:Record<string,[typeof Clock,string]>={
 'Offline attendance':[CloudOff,'Check saved scans and sync status'],
 'Correction requests':[FileText,'Review changes to attendance records'],
 'Scan diagnostics':[Activity,'Check why a scan failed'],
 'Overtime approvals':[Clock,'Manage overtime requests'],
 'Face recognition':[ScanFace,'Enroll a face or verify a worker'],
};

export default function AttendanceTools({tools,tab,pending,choose}:{tools:string[];tab:string;pending:number;choose:(tool:string)=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 return <>
  <button type="button" aria-haspopup="dialog" className={'tools-trigger '+(tools.includes(tab)&&tab!=='Face recognition'?'selected':'')} onClick={()=>dialog.current?.showModal()}>
   <Grid2X2 size={16}/>More tools{pending>0&&<b aria-label={pending+' pending offline entries'}>{pending}</b>}
  </button>
  {typeof document!=='undefined'&&createPortal(<dialog ref={dialog} className="attendance-menu" aria-labelledby="attendance-menu-title" onClick={event=>{
   if(event.target===event.currentTarget)dialog.current?.close();
  }}>
   <div>
    <header><h2 id="attendance-menu-title">Attendance tools</h2><button type="button" aria-label="Close tools" onClick={()=>dialog.current?.close()}><X size={20}/></button></header>
    {tools.map(tool=>{
     const [Icon,hint]=details[tool]??[FileText,''];
     return <button type="button" key={tool} className={tool==='Face recognition'?'face-menu-link':undefined} aria-current={tab===tool?'page':undefined} onClick={()=>{dialog.current?.close();choose(tool)}}>
      <Icon size={21}/><span><strong>{tool==='Face recognition'?'Enroll or verify a face':tool}</strong><small>{hint}</small></span>
      {tool==='Offline attendance'&&pending>0&&<b>{pending}</b>}<ChevronRight size={16}/>
     </button>
    })}
   </div>
  </dialog>,document.body)}
 </>;
}
