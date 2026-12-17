-- Keep unanswered checkouts available for correction without blocking later days.
SET LOCAL lock_timeout = '3s';
CREATE UNIQUE INDEX hewers_one_open_shift_per_manila_day
ON public.hewers_attendance (workspace_id, worker_id, ((time_in AT TIME ZONE 'Asia/Manila')::date))
WHERE time_out IS NULL;
DROP INDEX public.hewers_one_open_shift;
