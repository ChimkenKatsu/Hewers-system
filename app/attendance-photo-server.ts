import { attendancePhotoExpires, validateAttendancePhoto, type AttendancePhotoEvent } from './attendance-photo';
import { eq, sb, usesSupabase } from './supabase-server';
import { commit, type context } from './server-access';
import type { Attendance, State } from './model';

export async function commitAttendancePhoto(
 ctx: Awaited<ReturnType<typeof context>>, state: State, attendance: Attendance, photo: unknown, event: AttendancePhotoEvent
) {
 if (photo === undefined || !usesSupabase()) return commit(ctx, state);
 const expiresAt = attendancePhotoExpires(Date.now());
 if(event==='out')attendance.checkoutPhotoExpiresAt=expiresAt;
 else attendance.photoExpiresAt=expiresAt;
 await sb('hewers_attendance_photos', 'POST', {
  workspace_id: ctx.access.owner,
  attendance_id: attendance.id,
  photo_data: validateAttendancePhoto(photo),
  expires_at: expiresAt, event,
 });
 try {
  return await commit(ctx, state);
 } catch (error) {
  // Leave uncertain commits intact. Unattached photos cannot be fetched and expire automatically.
  if (error instanceof Error && error.message.startsWith('CONFLICT:')) {
   await sb('hewers_attendance_photos?workspace_id='+eq(ctx.access.owner)+'&attendance_id='+eq(attendance.id)+'&event='+eq(event),'DELETE').catch(()=>{});
  }
  throw error;
 }
}


