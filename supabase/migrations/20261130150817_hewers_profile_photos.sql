create table if not exists public.hewers_profiles (
 workspace_id text not null references public.hewers_workspaces(id),
 kind text not null check (kind in ('worker','account')),
 person_id text not null,
 display_name text not null check (length(display_name) between 1 and 120),
 photo_data text check (photo_data is null or length(photo_data) <= 1400000),
 updated_at timestamptz not null default now(),
 primary key(workspace_id,kind,person_id)
);
alter table public.hewers_profiles enable row level security;
revoke all on public.hewers_profiles from anon, authenticated;
grant select,insert,update,delete on public.hewers_profiles to service_role;
