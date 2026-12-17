import {clockLabel} from './clock-label';
import {attendanceShift,attendanceHours,recordSchedule} from './shift-policy';
import type {State} from './model';
// Explicit allowlist: no face descriptors, staff permissions, or authentication data.
export function googleRows(state:State,{includeNotes=false}: {includeNotes?:boolean}={}){
 const site=(id:string)=>state.sites.find(s=>s.id===id)?.name||id;
 const worker=(id:string)=>state.workers.find(w=>w.id===id)?.name||id;
 const pht=(value:string|null)=>value?new Date(new Date(value).getTime()+8*60*60*1000).toISOString().slice(0,19).replace('T',' '):'';
 const localTime=(value:string|null)=>{const local=pht(value);return local?local.slice(0,11)+clockLabel(local.slice(11)):''};
 const hours=(start:string,end:string|null)=>end?Math.round((new Date(end).getTime()-new Date(start).getTime())/3600000*100)/100:'';
 const delta=(type:string,quantity:number,adjustment?:number)=>adjustment??(['Issue','Damage','Loss'].includes(type)?-quantity:quantity);
 return {
  Attendance:[['Record ID','Worker','Site','Time in (UTC)','Time out (UTC)','Method','Worker ID','Trade / role','Attendance date (PHT)','Time in (AM)','Time out (PM)','Status','Elapsed hours (no break deduction)','Time-out method','Correction request ID','Shift','Arrival','Late minutes','Overtime approval ID','Scheduled start (PHT)','Scheduled end (PHT)','Unpaid break','Worked hours','Regular hours','Undertime minutes','Early departure minutes','Time out (AM)','Time in (PM)',...(includeNotes?['Note']:[])],...state.attendance.map(a=>{const calculated=attendanceHours(a),schedule=recordSchedule(a);return [a.id,worker(a.workerId),site(a.siteId),a.timeIn,a.timeOut||'',a.method+(a.correctionId?' / admin-corrected':''),a.workerId,state.workers.find(w=>w.id===a.workerId)?.trade||'',pht(a.timeIn).slice(0,10),localTime(a.timeIn),localTime(a.timeOutMethod?.endsWith('Morning only')?null:a.timeOut),a.timeOut?'Completed':a.lunchOut&&!a.lunchIn?'At lunch':'Checked in',hours(a.timeIn,a.timeOut),a.timeOutMethod||'',a.correctionId||'',a.shiftKind==='overtime'?'Overtime':'Regular',attendanceShift(a).label,attendanceShift(a).lateMinutes,a.overtimeApprovalId||'',clockLabel(schedule.start),clockLabel(schedule.end),a.paidLunch?'None (paid lunch)':schedule.breakStart?clockLabel(schedule.breakStart)+'–'+clockLabel(schedule.breakEnd||''):'None',calculated.workedMinutes===null?'':Number((calculated.workedMinutes!/60).toFixed(3)),calculated.regularMinutes===null?'':Number((calculated.regularMinutes!/60).toFixed(3)),calculated.undertimeMinutes??'',calculated.earlyDepartureMinutes??'',localTime(a.timeOutMethod?.endsWith('Morning only')?a.timeOut:a.lunchOut||null),localTime(a.lunchIn||null),...(includeNotes?[a.note]:[])]})],
  Inventory:[['Material ID','Material','Site','Quantity','Unit','Minimum','Site location','Stock status','Quantity below minimum'],...state.materials.map(m=>[m.id,m.name,site(m.siteId),m.balance,m.unit,m.minimum,state.sites.find(s=>s.id===m.siteId)?.location||'',m.archivedAt?'Archived':m.balance<=m.minimum?'Low stock':'In stock',m.archivedAt?0:Math.max(0,Math.round((m.minimum-m.balance)*1000)/1000)])],
  Movements:[['Record ID','Material','Site','Type','Quantity','Recorded (UTC)','Material ID','Unit','Stock change (+/-)','Recorded date (PHT)','Recorded time (PHT)','Reconciliation request ID',...(includeNotes?['Reference / reason','Recorded by']:[])],...state.movements.map(m=>[m.id,state.materials.find(x=>x.id===m.materialId)?.name||m.materialId,site(m.siteId),m.type,m.adjustmentDelta??m.quantity,m.created,m.materialId,state.materials.find(x=>x.id===m.materialId)?.unit||'',delta(m.type,m.quantity,m.adjustmentDelta),pht(m.created).slice(0,10),pht(m.created),m.reconciliationId||'',...(includeNotes?[m.note,m.actor]:[])])],
 };
}


