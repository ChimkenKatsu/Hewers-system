export const ATTENDANCE_PHOTO_RETENTION_MS=15*24*60*60*1000;
export function validateAttendancePhoto(value:unknown):string{
 if(typeof value!=='string'||value.length>90000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))throw Error('Invalid attendance photo');
 let bytes:string;try{bytes=atob(value.slice(value.indexOf(',')+1))}catch{throw Error('Invalid attendance photo')}
 if(bytes.length>65000||!bytes.startsWith('\xff\xd8\xff')||!bytes.endsWith('\xff\xd9'))throw Error('Invalid attendance photo');
 return value;
}
export function attendancePhotoExpires(created:number){if(!Number.isFinite(created))throw Error('Invalid photo time');return new Date(created+ATTENDANCE_PHOTO_RETENTION_MS).toISOString()}

export type AttendancePhotoEvent='in'|'out';

export function attendancePhotoLink(record:{id:string;photoExpiresAt?:string;checkoutPhotoExpiresAt?:string},workspaceId:string,origin='',event:AttendancePhotoEvent='in'){
 const expires=event==='out'?record.checkoutPhotoExpiresAt:record.photoExpiresAt;
 if(!expires || !(Date.parse(expires)>Date.now()))return '';
 return origin+'/api/attendance-photo?'+new URLSearchParams({id:record.id,workspace:workspaceId,format:'image',event});
}
