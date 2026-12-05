import {attendancePhotoLink,type AttendancePhotoEvent} from './attendance-photo';
import type {Attendance} from './model';

export default function AttendancePhoto({record,workspaceId,size=48,event='in'}:{record:Attendance;workspaceId:string;size?:number;event?:AttendancePhotoEvent}){
 const source=attendancePhotoLink(record,workspaceId,'',event);
 if(!source)return null;
 return <img src={source} alt={event==='out'?'Time-out camera capture':'Time-in camera capture'} width={size} height={size}
  style={{display:'block',objectFit:'cover',borderRadius:6,marginTop:4}}/>;
}

