create function public.hewers_commit_attendance_photo(
  p_owner text,
  p_revision bigint,
  p_state jsonb,
  p_attendance_id text,
  p_event text,
  p_photo text,
  p_expires_at timestamptz
) returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if jsonb_typeof(p_state) is distinct from 'object'
    or p_event is null or p_event not in ('in', 'out')
    or p_expires_at is null
    or not exists (
      select 1 from jsonb_array_elements(p_state->'attendance') as entry
      where entry->>'id' = p_attendance_id
        and (entry->>(case p_event when 'in' then 'photoExpiresAt' else 'checkoutPhotoExpiresAt' end))::timestamptz = p_expires_at
    )
  then
    raise exception 'Attendance photo must be attached to its event';
  end if;

  if not public.hewers_commit(p_owner, p_revision, p_state) then
    return false;
  end if;

  insert into public.hewers_attendance_photos (
    workspace_id, attendance_id, event, photo_data, expires_at
  ) values (p_owner, p_attendance_id, p_event, p_photo, p_expires_at);
  return true;
end;
$$;

revoke all on function public.hewers_commit_attendance_photo(text, bigint, jsonb, text, text, text, timestamptz)
  from public, anon, authenticated;
grant execute on function public.hewers_commit_attendance_photo(text, bigint, jsonb, text, text, text, timestamptz)
  to service_role;
