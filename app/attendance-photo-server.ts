import { attendancePhotoExpires, validateAttendancePhoto } from './attendance-photo';
import { eq, sb, usesSupabase } from './supabase-server';
import { commit, type context } from './server-access';
import type { Attendance, State } from './model';

export async function commitTimeInPhoto(
 ctx: Awaited<ReturnType<typeof context>>, state: State, attendance: Attendance, photo: unknown
) {
 if (photo === undefined || !usesSupabase()) return commit(ctx, state);
 attendance.photoExpiresAt = attendancePhotoExpires(Date.now());
 await sb('hewers_attendance_photos', 'POST', {
  workspace_id: ctx.access.owner,
  attendance_id: attendance.id,
  photo_data: validateAttendancePhoto(photo),
  expires_at: attendance.photoExpiresAt,
 });
 try {
  return await commit(ctx, state);
 } catch (error) {
  // Leave uncertain commits intact. Unattached photos cannot be fetched and expire automatically.
  if (error instanceof Error && error.message.startsWith('CONFLICT:')) {
   await sb('hewers_attendance_photos?workspace_id='+eq(ctx.access.owner)+'&attendance_id='+eq(attendance.id),'DELETE').catch(()=>{});
  }
  throw error;
 }
}

