import { attendancePhotoExpires, validateAttendancePhoto, type AttendancePhotoEvent } from './attendance-photo';
import { rpc, usesSupabase } from './supabase-server';
import { commit, type context } from './server-access';
import {visibleState} from './permissions';
import type { Attendance, State } from './model';

export async function commitAttendancePhoto(
 ctx: Awaited<ReturnType<typeof context>>, state: State, attendance: Attendance,
 photo: unknown, event: AttendancePhotoEvent, capturedAt = new Date().toISOString()
) {
 const expiresAt=attendancePhotoExpires(Date.parse(capturedAt));
 if(photo===undefined||!usesSupabase()||Date.parse(expiresAt)<=Date.now())return commit(ctx,state);
 const photoData = validateAttendancePhoto(photo);
 if(event==='out')attendance.checkoutPhotoExpiresAt=expiresAt;
 else attendance.photoExpiresAt=expiresAt;
 const committed = await rpc('hewers_commit_attendance_photo', {
  p_owner: ctx.access.owner, p_revision: ctx.revision, p_state: state,
  p_attendance_id: attendance.id, p_event: event, p_photo: photoData, p_expires_at: expiresAt,
 });
 if (!committed) throw Error('CONFLICT: Workspace changed. Refresh and try again.');
 return {state:visibleState(state,ctx.access),revision:ctx.revision+1,actor:ctx.access.email,access:ctx.access};
}


