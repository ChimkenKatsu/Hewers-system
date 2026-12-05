alter table public.hewers_attendance_photos
 add column event text not null default 'in' check (event in ('in','out')),
 drop constraint hewers_attendance_photos_pkey,
 add primary key (workspace_id, attendance_id, event);
