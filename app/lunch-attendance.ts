import {day, type State} from './model';
import {recordSchedule, shiftTime} from './shift-policy';

export const scannerActions = {in:'Time in (AM)', out:'Time out (PM)', 'morning-out':'Time out (AM only - half day)', 'lunch-out':'Time out (AM)', 'lunch-in':'Time in (PM)'} as const;
export type ScannerAction = keyof typeof scannerActions;

export function recordLunch(state:State, workerId:string, action:'lunch-out'|'lunch-in', now:string, actor:string, allowClosed=false){
 const worker=state.workers.find(item=>item.id===workerId);
 const record=state.attendance.find(item=>item.workerId===workerId&&(allowClosed||!item.timeOut)&&item.shiftKind!=='overtime'&&day(item.timeIn)===day(now));
 if(!worker||!record){
  const closed=state.attendance.some(item=>item.workerId===workerId&&item.timeOut&&day(item.timeIn)===day(now)&&item.shiftKind!=='overtime');
  if(closed)throw Error('Today’s shift is already closed. Ask an administrator to review the checkout.');
  throw Error('No Time in (AM) found today. Check for a pending offline scan or ask an administrator to verify the arrival time.');
 }
 const existing=action==='lunch-out'?record.lunchOut:record.lunchIn;
 if(existing)return {state,recordedAt:existing,alreadyRecorded:true,attendanceId:record.id};
 if(record.timeOut&&Date.parse(now)>=Date.parse(record.timeOut))throw Error('The lunch scan must occur before the end-of-day Time Out.');
 if(Date.parse(now)>=shiftTime(day(now),recordSchedule(record).end))throw Error('Lunch scans close at the scheduled shift end.');
 if(action==='lunch-in'&&!record.lunchOut)throw Error('Record Time out (AM) before Time in (PM).');
 const previous=action==='lunch-in'?record.lunchOut!:record.timeIn;
 if(Date.parse(now)<=Date.parse(previous))throw Error('The lunch scan must occur after the previous attendance event.');
 const next=structuredClone(state);
 const updated=next.attendance.find(item=>item.id===record.id)!;
 if(action==='lunch-out')updated.lunchOut=now;
 else updated.lunchIn=now;
 next.audit.unshift({id:crypto.randomUUID(),action:worker.name+' · '+scannerActions[action],created:now,actor,siteId:record.siteId,kind:'face-check'});
 return {state:next,recordedAt:now,alreadyRecorded:false,attendanceId:record.id};
}

export function checkLunchCheckout(record:State['attendance'][number],at:string){
 if(record.lunchOut&&!record.lunchIn)throw Error('Record Time in (PM) before Time out (PM). If you missed the return scan, request a lunch correction.');
 if(record.lunchIn&&Date.parse(at)<=Date.parse(record.lunchIn))throw Error('Time Out must be after Time in (PM).');
}
