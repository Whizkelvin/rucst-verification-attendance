-- Initial Regent Exam Verify schema. Safe to re-run from the Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete restrict,
  surname text not null,
  other_names text not null,
  email text not null,
  role text not null check (role in ('system_admin', 'exam_officer', 'accounts_office', 'invigilator')),
  must_change_password boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint users_surname_nonempty check (length(btrim(surname)) between 1 and 100),
  constraint users_other_names_nonempty check (length(btrim(other_names)) between 1 and 150),
  constraint users_email_nonempty check (length(btrim(email)) between 3 and 254)
);

create table if not exists public.eligible_students (
  id uuid primary key default gen_random_uuid(),
  surname text not null,
  other_names text not null,
  programme text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint eligible_students_surname_nonempty check (length(btrim(surname)) between 1 and 100),
  constraint eligible_students_other_names_nonempty check (length(btrim(other_names)) between 1 and 150),
  constraint eligible_students_programme_nonempty check (length(btrim(programme)) between 1 and 150)
);

create table if not exists public.exam_candidates (
  id uuid primary key default gen_random_uuid(),
  eligible_student_id uuid not null references public.eligible_students(id) on delete restrict,
  student_id text not null,
  approved_by uuid not null references public.users(id) on delete restrict,
  approved_at timestamptz not null default now(),
  constraint exam_candidates_student_id_nonempty check (length(btrim(student_id)) between 1 and 80)
);

create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  course_name text not null,
  course_code text not null,
  level text not null,
  exam_date timestamptz not null,
  lecturer_name text not null,
  duration_minutes integer not null check (duration_minutes between 1 and 1440),
  semester text not null,
  status text not null default 'scheduled' check (status in ('scheduled', 'in_progress', 'completed', 'cancelled')),
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint exams_course_name_nonempty check (length(btrim(course_name)) between 1 and 150),
  constraint exams_course_code_nonempty check (length(btrim(course_code)) between 1 and 40),
  constraint exams_level_nonempty check (length(btrim(level)) between 1 and 30),
  constraint exams_lecturer_nonempty check (length(btrim(lecturer_name)) between 1 and 150),
  constraint exams_semester_nonempty check (length(btrim(semester)) between 1 and 60)
);

create table if not exists public.exam_attendance (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete restrict,
  candidate_id uuid not null references public.exam_candidates(id) on delete restrict,
  eligible_student_id uuid not null references public.eligible_students(id) on delete restrict,
  student_id text not null,
  programme text not null,
  course_code text not null,
  booklet_serial text,
  status text not null check (status in ('present', 'absent')),
  marked_by uuid not null references public.users(id) on delete restrict,
  marked_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint exam_attendance_booklet_length check (booklet_serial is null or length(btrim(booklet_serial)) between 1 and 80),
  constraint exam_attendance_exam_candidate_unique unique (exam_id, candidate_id)
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.users(id) on delete set null,
  actor_name text not null,
  actor_role text not null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now()
);

create unique index if not exists eligible_students_identity_unique
  on public.eligible_students (lower(btrim(surname)), lower(btrim(other_names)), lower(btrim(programme)));
create unique index if not exists exam_candidates_student_id_unique
  on public.exam_candidates (lower(btrim(student_id)));
create unique index if not exists exam_candidates_roster_student_unique
  on public.exam_candidates (eligible_student_id);
create index if not exists eligible_students_programme_idx on public.eligible_students (programme);
create index if not exists exams_date_status_idx on public.exams (exam_date, status);
create index if not exists exam_attendance_exam_marked_idx on public.exam_attendance (exam_id, marked_at desc);
create index if not exists exam_attendance_marker_marked_idx on public.exam_attendance (marked_by, marked_at desc);
create index if not exists audit_logs_created_at_idx on public.audit_logs (created_at desc);
create index if not exists audit_logs_actor_idx on public.audit_logs (actor_id, created_at desc);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists users_touch_updated_at on public.users;
create trigger users_touch_updated_at before update on public.users
for each row execute function public.touch_updated_at();
drop trigger if exists eligible_students_touch_updated_at on public.eligible_students;
create trigger eligible_students_touch_updated_at before update on public.eligible_students
for each row execute function public.touch_updated_at();
drop trigger if exists exams_touch_updated_at on public.exams;
create trigger exams_touch_updated_at before update on public.exams
for each row execute function public.touch_updated_at();
drop trigger if exists exam_attendance_touch_updated_at on public.exam_attendance;
create trigger exam_attendance_touch_updated_at before update on public.exam_attendance
for each row execute function public.touch_updated_at();

create or replace function public.is_active_staff()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.users u
    where u.id = auth.uid() and u.is_active and not u.must_change_password
  );
$$;

create or replace function public.has_staff_role(p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.users u
    where u.id = auth.uid()
      and u.is_active and not u.must_change_password
      and u.role = any(p_roles)
  );
$$;

create or replace function public.write_audit_event(
  p_actor_id uuid,
  p_action text,
  p_entity_type text,
  p_entity_id uuid,
  p_details jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor public.users%rowtype;
  audit_id uuid;
begin
  select * into actor from public.users where id = p_actor_id;
  if not found then
    raise exception 'Audit actor profile not found';
  end if;
  if p_action is null or length(btrim(p_action)) = 0
    or p_entity_type is null or length(btrim(p_entity_type)) = 0 then
    raise exception 'Audit action and entity type are required';
  end if;
  insert into public.audit_logs (actor_id, actor_name, actor_role, action, entity_type, entity_id, details)
  values (
    actor.id,
    concat_ws(' ', nullif(btrim(actor.other_names), ''), nullif(btrim(actor.surname), '')),
    actor.role,
    left(p_action, 80),
    left(p_entity_type, 80),
    p_entity_id,
    case when jsonb_typeof(p_details) = 'object' then p_details else '{}'::jsonb end
  )
  returning id into audit_id;
  return audit_id;
end;
$$;

create or replace function public.audit_application_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor public.users%rowtype;
  actor_id_value uuid := auth.uid();
  entity_id_value uuid;
  action_value text;
  entity_value text;
begin
  if tg_op = 'DELETE' then
    entity_id_value := (to_jsonb(old)->>'id')::uuid;
  else
    entity_id_value := (to_jsonb(new)->>'id')::uuid;
  end if;

  select * into actor from public.users where id = actor_id_value;
  if actor_id_value is not null and found then
    if tg_table_name = 'eligible_students' then
      entity_value := 'eligible_student';
      action_value := case tg_op when 'INSERT' then 'roster.created' when 'UPDATE' then 'roster.updated' else 'roster.deleted' end;
    elsif tg_table_name = 'exam_candidates' then
      entity_value := 'exam_candidate';
      action_value := case tg_op when 'INSERT' then 'student_id.approved' when 'UPDATE' then 'student_id.updated' else 'student_id.revoked' end;
    elsif tg_table_name = 'exams' then
      entity_value := 'exam';
      action_value := case tg_op when 'INSERT' then 'exam.created' when 'UPDATE' then 'exam.updated' else 'exam.deleted' end;
    elsif tg_table_name = 'exam_attendance' then
      entity_value := 'exam_attendance';
      action_value := case tg_op when 'INSERT' then 'attendance.created' when 'UPDATE' then 'attendance.updated' else 'attendance.deleted' end;
    end if;

    insert into public.audit_logs (actor_id, actor_name, actor_role, action, entity_type, entity_id, details)
    values (
      actor.id,
      concat_ws(' ', nullif(btrim(actor.other_names), ''), nullif(btrim(actor.surname), '')),
      actor.role,
      action_value,
      entity_value,
      entity_id_value,
      jsonb_build_object('source', 'application')
    );
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists eligible_students_audit on public.eligible_students;
create trigger eligible_students_audit after insert or update or delete on public.eligible_students
for each row execute function public.audit_application_change();
drop trigger if exists exam_candidates_audit on public.exam_candidates;
create trigger exam_candidates_audit after insert or update or delete on public.exam_candidates
for each row execute function public.audit_application_change();
drop trigger if exists exams_audit on public.exams;
create trigger exams_audit after insert or update or delete on public.exams
for each row execute function public.audit_application_change();
drop trigger if exists exam_attendance_audit on public.exam_attendance;
create trigger exam_attendance_audit after insert or update or delete on public.exam_attendance
for each row execute function public.audit_application_change();

create or replace function public.create_staff_profile(
  p_actor_id uuid,
  p_user_id uuid,
  p_email text,
  p_surname text,
  p_other_names text,
  p_role text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor public.users%rowtype;
begin
  select * into actor from public.users where id = p_actor_id and is_active and not must_change_password;
  if not found or actor.role not in ('system_admin', 'exam_officer') then
    raise exception 'An active System Admin or Exam Officer is required';
  end if;
  if p_role not in ('exam_officer', 'accounts_office', 'invigilator') then
    raise exception 'The requested staff role is not permitted';
  end if;
  if actor.role = 'exam_officer' and p_role not in ('accounts_office', 'invigilator') then
    raise exception 'Exam Officers may create only Accounts Officers and Invigilators';
  end if;
  if p_user_id is null or p_email is null or length(btrim(p_email)) not between 3 and 254
    or p_surname is null or length(btrim(p_surname)) not between 1 and 100
    or p_other_names is null or length(btrim(p_other_names)) not between 1 and 150 then
    raise exception 'Valid staff name and email are required';
  end if;

  insert into public.users (id, surname, other_names, email, role, must_change_password, is_active)
  values (p_user_id, btrim(p_surname), btrim(p_other_names), lower(btrim(p_email)), p_role, true, true);
  perform public.write_audit_event(
    actor.id, 'staff.created', 'staff_user', p_user_id,
    jsonb_build_object('role', p_role)
  );
  return p_user_id;
end;
$$;

create or replace function public.manage_staff_profile(
  p_actor_id uuid,
  p_target_id uuid,
  p_surname text,
  p_other_names text,
  p_role text,
  p_is_active boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor public.users%rowtype;
  target public.users%rowtype;
  action_value text;
begin
  select * into actor from public.users where id = p_actor_id and role = 'system_admin' and is_active and not must_change_password;
  if not found then raise exception 'An active System Admin is required'; end if;
  if p_target_id is null or p_target_id = p_actor_id then
    raise exception 'Administrators cannot manage their own account';
  end if;
  select * into target from public.users where id = p_target_id for update;
  if not found then raise exception 'Staff account not found'; end if;
  if target.role = 'system_admin' then raise exception 'System Admin accounts cannot be managed here'; end if;
  if p_role not in ('exam_officer', 'accounts_office', 'invigilator') then raise exception 'The requested staff role is not permitted'; end if;
  if p_surname is null or length(btrim(p_surname)) not between 1 and 100
    or p_other_names is null or length(btrim(p_other_names)) not between 1 and 150
    or p_is_active is null then
    raise exception 'Valid staff names and account status are required';
  end if;

  update public.users
  set surname = btrim(p_surname),
      other_names = btrim(p_other_names),
      role = p_role,
      is_active = p_is_active
  where id = p_target_id;

  action_value := case
    when target.is_active and not p_is_active then 'staff.suspended'
    when not target.is_active and p_is_active then 'staff.reactivated'
    else 'staff.updated'
  end;
  perform public.write_audit_event(
    actor.id, action_value, 'staff_user', target.id,
    jsonb_build_object('role', p_role, 'is_active', p_is_active)
  );
  return jsonb_build_object('success', true, 'action', action_value);
end;
$$;

create or replace function public.complete_password_change(p_actor_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor public.users%rowtype;
begin
  select * into actor from public.users where id = p_actor_id and is_active for update;
  if not found then raise exception 'Active staff profile not found'; end if;
  if not actor.must_change_password then raise exception 'No first-login password change is pending'; end if;
  update public.users set must_change_password = false where id = p_actor_id;
  perform public.write_audit_event(actor.id, 'staff.password_change_completed', 'staff_user', actor.id, '{}'::jsonb);
end;
$$;

create or replace function public.verify_exam_candidate(
  p_exam_id uuid,
  p_student_id text,
  p_surname text,
  p_other_names text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  matched record;
begin
  if not public.has_staff_role(array['invigilator']) then
    raise exception 'An active Invigilator who has changed their temporary password is required';
  end if;
  if not exists (select 1 from public.exams e where e.id = p_exam_id and e.status in ('scheduled', 'in_progress')) then
    return jsonb_build_object('valid', false, 'message', 'This exam session is unavailable or closed.');
  end if;

  select c.id as candidate_id, c.student_id, s.id as eligible_student_id, s.surname, s.other_names, s.programme
  into matched
  from public.exam_candidates c
  join public.eligible_students s on s.id = c.eligible_student_id
  where lower(btrim(c.student_id)) = lower(btrim(coalesce(p_student_id, '')))
    and lower(btrim(s.surname)) = lower(btrim(coalesce(p_surname, '')))
    and lower(btrim(s.other_names)) = lower(btrim(coalesce(p_other_names, '')))
  limit 1;

  if not found then
    return jsonb_build_object('valid', false, 'message', 'The ID or name does not match an approved student. Attendance was not recorded.');
  end if;
  return jsonb_build_object(
    'valid', true,
    'student_id', matched.student_id,
    'surname', matched.surname,
    'other_names', matched.other_names,
    'programme', matched.programme
  );
end;
$$;

create or replace function public.record_exam_attendance(
  p_exam_id uuid,
  p_student_id text,
  p_surname text,
  p_other_names text,
  p_status text,
  p_booklet_serial text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  verified jsonb;
  exam_row public.exams%rowtype;
  candidate_row public.exam_candidates%rowtype;
  student_row public.eligible_students%rowtype;
  attendance_id uuid;
begin
  if not public.has_staff_role(array['invigilator']) then
    raise exception 'An active Invigilator who has changed their temporary password is required';
  end if;
  if p_status not in ('present', 'absent') then raise exception 'Attendance status must be present or absent'; end if;
  if p_booklet_serial is not null and (length(btrim(p_booklet_serial)) < 1 or length(btrim(p_booklet_serial)) > 80) then
    raise exception 'Answer-booklet serial must be 1 to 80 characters';
  end if;

  verified := public.verify_exam_candidate(p_exam_id, p_student_id, p_surname, p_other_names);
  if not coalesce((verified->>'valid')::boolean, false) then
    return jsonb_build_object('error', coalesce(verified->>'message', 'Student identity could not be verified.'));
  end if;
  select * into exam_row from public.exams where id = p_exam_id and status in ('scheduled', 'in_progress');
  select * into candidate_row from public.exam_candidates where lower(btrim(student_id)) = lower(btrim(p_student_id));
  select * into student_row from public.eligible_students where id = candidate_row.eligible_student_id;

  insert into public.exam_attendance (
    exam_id, candidate_id, eligible_student_id, student_id, programme, course_code,
    booklet_serial, status, marked_by, marked_at
  ) values (
    exam_row.id, candidate_row.id, student_row.id, candidate_row.student_id, student_row.programme, exam_row.course_code,
    case when p_status = 'absent' then null else nullif(btrim(p_booklet_serial), '') end,
    p_status, auth.uid(), now()
  )
  on conflict (exam_id, candidate_id) do update
  set status = excluded.status,
      booklet_serial = excluded.booklet_serial,
      marked_by = excluded.marked_by,
      marked_at = excluded.marked_at,
      programme = excluded.programme,
      course_code = excluded.course_code
  returning id into attendance_id;

  return jsonb_build_object('success', true, 'id', attendance_id, 'student_id', candidate_row.student_id, 'status', p_status);
end;
$$;

create or replace function public.get_invigilator_attendance(p_exam_id uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  result jsonb;
begin
  if not public.has_staff_role(array['invigilator']) then
    raise exception 'An active Invigilator who has changed their temporary password is required';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id,
    'course_code', a.course_code,
    'course_name', e.course_name,
    'student_id', a.student_id,
    'surname', s.surname,
    'other_names', s.other_names,
    'programme', a.programme,
    'status', a.status,
    'booklet_serial', a.booklet_serial,
    'marked_at', a.marked_at
  ) order by a.marked_at desc), '[]'::jsonb)
  into result
  from public.exam_attendance a
  join public.exams e on e.id = a.exam_id
  join public.eligible_students s on s.id = a.eligible_student_id
  where a.marked_by = auth.uid() and (p_exam_id is null or a.exam_id = p_exam_id);
  return result;
end;
$$;

alter table public.users enable row level security;
alter table public.eligible_students enable row level security;
alter table public.exam_candidates enable row level security;
alter table public.exams enable row level security;
alter table public.exam_attendance enable row level security;
alter table public.audit_logs enable row level security;

drop policy if exists users_select_authorized on public.users;
create policy users_select_authorized on public.users
for select to authenticated
using (
  id = auth.uid()
  or public.has_staff_role(array['system_admin'])
  or (public.has_staff_role(array['exam_officer']) and role in ('accounts_office', 'invigilator'))
);

drop policy if exists eligible_students_select_accounts_exam on public.eligible_students;
create policy eligible_students_select_accounts_exam on public.eligible_students
for select to authenticated
using (public.has_staff_role(array['accounts_office', 'exam_officer']));
drop policy if exists eligible_students_accounts_insert on public.eligible_students;
create policy eligible_students_accounts_insert on public.eligible_students
for insert to authenticated
with check (public.has_staff_role(array['accounts_office']));
drop policy if exists eligible_students_accounts_update on public.eligible_students;
create policy eligible_students_accounts_update on public.eligible_students
for update to authenticated
using (public.has_staff_role(array['accounts_office']))
with check (public.has_staff_role(array['accounts_office']));
drop policy if exists eligible_students_accounts_delete on public.eligible_students;
create policy eligible_students_accounts_delete on public.eligible_students
for delete to authenticated
using (public.has_staff_role(array['accounts_office']));

drop policy if exists exam_candidates_exam_officer_select on public.exam_candidates;
create policy exam_candidates_exam_officer_select on public.exam_candidates
for select to authenticated
using (public.has_staff_role(array['exam_officer']));
drop policy if exists exam_candidates_exam_officer_insert on public.exam_candidates;
create policy exam_candidates_exam_officer_insert on public.exam_candidates
for insert to authenticated
with check (
  public.has_staff_role(array['exam_officer'])
  and approved_by = auth.uid()
);

drop policy if exists exams_staff_select on public.exams;
create policy exams_staff_select on public.exams
for select to authenticated
using (public.has_staff_role(array['exam_officer', 'invigilator']));
drop policy if exists exams_exam_officer_insert on public.exams;
create policy exams_exam_officer_insert on public.exams
for insert to authenticated
with check (public.has_staff_role(array['exam_officer']) and created_by = auth.uid());
drop policy if exists exams_exam_officer_update on public.exams;
create policy exams_exam_officer_update on public.exams
for update to authenticated
using (public.has_staff_role(array['exam_officer']))
with check (public.has_staff_role(array['exam_officer']));

drop policy if exists exam_attendance_exam_officer_select on public.exam_attendance;
create policy exam_attendance_exam_officer_select on public.exam_attendance
for select to authenticated
using (public.has_staff_role(array['exam_officer']));
drop policy if exists exam_attendance_invigilator_own_select on public.exam_attendance;
create policy exam_attendance_invigilator_own_select on public.exam_attendance
for select to authenticated
using (public.has_staff_role(array['invigilator']) and marked_by = auth.uid());

drop policy if exists audit_logs_admin_select on public.audit_logs;
create policy audit_logs_admin_select on public.audit_logs
for select to authenticated
using (public.has_staff_role(array['system_admin']));

grant usage on schema public to authenticated, service_role;
revoke all on public.users, public.eligible_students, public.exam_candidates, public.exams, public.exam_attendance, public.audit_logs from public, anon, authenticated;
grant select on public.users, public.eligible_students, public.exam_candidates, public.exams, public.exam_attendance, public.audit_logs to authenticated;
grant insert, update, delete on public.eligible_students to authenticated;
grant insert on public.exam_candidates to authenticated;
grant insert, update on public.exams to authenticated;
grant select, insert, update, delete on public.users, public.eligible_students, public.exam_candidates, public.exams, public.exam_attendance, public.audit_logs to service_role;

revoke all on function public.touch_updated_at() from public, anon, authenticated;
revoke all on function public.is_active_staff() from public, anon;
revoke all on function public.has_staff_role(text[]) from public, anon;
revoke all on function public.write_audit_event(uuid, text, text, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.audit_application_change() from public, anon, authenticated;
revoke all on function public.create_staff_profile(uuid, uuid, text, text, text, text) from public, anon, authenticated;
revoke all on function public.manage_staff_profile(uuid, uuid, text, text, text, boolean) from public, anon, authenticated;
revoke all on function public.complete_password_change(uuid) from public, anon, authenticated;
revoke all on function public.verify_exam_candidate(uuid, text, text, text) from public, anon;
revoke all on function public.record_exam_attendance(uuid, text, text, text, text, text) from public, anon;
revoke all on function public.get_invigilator_attendance(uuid) from public, anon;
grant execute on function public.is_active_staff() to authenticated;
grant execute on function public.has_staff_role(text[]) to authenticated;
grant execute on function public.create_staff_profile(uuid, uuid, text, text, text, text) to service_role;
grant execute on function public.manage_staff_profile(uuid, uuid, text, text, text, boolean) to service_role;
grant execute on function public.complete_password_change(uuid) to service_role;
grant execute on function public.verify_exam_candidate(uuid, text, text, text) to authenticated;
grant execute on function public.record_exam_attendance(uuid, text, text, text, text, text) to authenticated;
grant execute on function public.get_invigilator_attendance(uuid) to authenticated;

-- After creating the first trusted Auth user in the Supabase Dashboard, promote it manually:
-- insert into public.users (id, surname, other_names, email, role, must_change_password, is_active)
-- select id, 'Trusted surname', 'Trusted other names', lower(email), 'system_admin', false, true
-- from auth.users where lower(email) = lower('trusted-admin@example.edu')
-- on conflict (id) do update set role = 'system_admin', must_change_password = false, is_active = true;
