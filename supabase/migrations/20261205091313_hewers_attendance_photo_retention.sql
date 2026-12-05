create table public.hewers_attendance_photos (
 workspace_id text not null references public.hewers_workspaces(id) on delete cascade,
 attendance_id text not null,
 photo_data text not null check (length(photo_data) between 25 and 90000),
 expires_at timestamptz not null default (now() + interval '360 hours'),
 primary key (workspace_id, attendance_id)
);
create index hewers_attendance_photos_expiry on public.hewers_attendance_photos(expires_at);
alter table public.hewers_attendance_photos enable row level security;
revoke all on public.hewers_attendance_photos from public, anon, authenticated;
grant select, insert, delete on public.hewers_attendance_photos to service_role;

create extension if not exists pg_cron;
select cron.schedule('hewers-attendance-photo-retention', '*/5 * * * *',
 'delete from public.hewers_attendance_photos where expires_at <= now()');
