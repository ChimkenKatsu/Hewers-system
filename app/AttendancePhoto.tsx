import {attendancePhotoLink} from './attendance-photo';
import type {Attendance} from './model';

export default function AttendancePhoto({record,workspaceId,size=48}:{record:Attendance;workspaceId:string;size?:number}){
 const source=attendancePhotoLink(record,workspaceId);
 if(!source)return null;
 return <img src={source} alt="Time-in camera capture" width={size} height={size}
  style={{display:'block',objectFit:'cover',borderRadius:6,marginTop:4}}/>;
}
