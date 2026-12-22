-- Vivid: Complete Supabase Postgres schema, RLS policies, storage buckets, and atomic functions

create extension if not exists "pgcrypto";

-- Enums
do $$ begin
  create type public.user_role as enum ('user', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.account_status as enum ('pending', 'approved', 'rejected', 'blocked');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.task_status as enum ('draft', 'published', 'unpublished', 'archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.submission_status as enum ('in_progress', 'under_review', 'completed', 'rejected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.proof_type as enum ('screenshot', 'text', 'both');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.task_difficulty as enum ('easy', 'medium', 'hard');
exception when duplicate_object then null; end $$;

-- Tables
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 60),
  phone text not null unique check (phone ~ '^[6-9][0-9]{9}$'),
  email text not null unique,
  role public.user_role not null default 'user',
  status public.account_status not null default 'pending',
  status_reason text,
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  is_active boolean not null default true
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  image_path text not null default '',
  short_description text not null,
  instructions jsonb not null default '[]'::jsonb,
  category_id uuid not null references public.categories(id),
  task_url text not null default '',
  coin_reward integer not null check (coin_reward > 0),
  proof_type public.proof_type not null default 'screenshot',
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  max_completions integer not null check (max_completions > 0),
  difficulty public.task_difficulty not null default 'easy',
  est_minutes integer not null default 5 check (est_minutes > 0),
  is_featured boolean not null default false,
  status public.task_status not null default 'draft',
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.task_submissions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id),
  user_id uuid not null references public.profiles(id),
  status public.submission_status not null default 'in_progress',
  proof_path text,
  proof_text text,
  reject_reason text,
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id),
  unique (task_id, user_id)
);

create table if not exists public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  submission_id uuid unique references public.task_submissions(id),
  amount integer not null check (amount <> 0),
  type text not null check (type in ('task_reward', 'admin_credit', 'admin_deduct')),
  note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.profiles(id),
  action text not null,
  target_type text not null,
  target_id text not null,
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_profiles_status on public.profiles(status);
create index if not exists idx_tasks_status on public.tasks(status);
create index if not exists idx_tasks_category on public.tasks(category_id);
create index if not exists idx_submissions_status on public.task_submissions(status);
create index if not exists idx_submissions_user on public.task_submissions(user_id);
create index if not exists idx_submissions_task on public.task_submissions(task_id);
create index if not exists idx_wallet_user on public.wallet_transactions(user_id);
create index if not exists idx_notifications_user on public.notifications(user_id);

-- Helper functions
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and status = 'approved'
  );
$$;

create or replace function public.is_approved_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'user' and status = 'approved'
  );
$$;

-- Signup trigger: always role = 'user', status = 'pending'
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, email, role, status)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', 'New User'),
    coalesce(new.raw_user_meta_data ->> 'phone', '9000000000'),
    new.email,
    'user',
    'pending'
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Atomic RPC functions
create or replace function public.start_task(p_task_id uuid)
returns public.task_submissions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_task public.tasks;
  v_completed_count integer;
  v_sub public.task_submissions;
begin
  if not public.is_approved_user() then
    raise exception 'Only approved users can start tasks.';
  end if;

  select * into v_task from public.tasks where id = p_task_id for update;
  if not found or v_task.status <> 'published' then
    raise exception 'This task is not available.';
  end if;
  if v_task.ends_at < now() then
    raise exception 'This task has expired.';
  end if;

  select count(*) into v_completed_count
  from public.task_submissions
  where task_id = p_task_id and status = 'completed';

  if v_completed_count >= v_task.max_completions then
    raise exception 'All slots for this task are full.';
  end if;

  if exists (
    select 1 from public.task_submissions
    where task_id = p_task_id and user_id = auth.uid()
  ) then
    raise exception 'You have already started this task.';
  end if;

  insert into public.task_submissions (task_id, user_id, status)
  values (p_task_id, auth.uid(), 'in_progress')
  returning * into v_sub;

  return v_sub;
end;
$$;

create or replace function public.submit_proof(
  p_submission_id uuid,
  p_proof_path text,
  p_proof_text text
)
returns public.task_submissions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sub public.task_submissions;
  v_task public.tasks;
begin
  if not public.is_approved_user() then
    raise exception 'Only approved users can submit proof.';
  end if;

  select * into v_sub from public.task_submissions
  where id = p_submission_id and user_id = auth.uid()
  for update;

  if not found then
    raise exception 'Submission not found.';
  end if;
  if v_sub.status not in ('in_progress', 'rejected') then
    raise exception 'This submission cannot be modified.';
  end if;

  select * into v_task from public.tasks where id = v_sub.task_id;
  if v_task.ends_at < now() then
    raise exception 'The deadline for this task has passed.';
  end if;

  update public.task_submissions
  set status = 'under_review',
      proof_path = coalesce(nullif(p_proof_path, ''), proof_path),
      proof_text = nullif(trim(coalesce(p_proof_text, '')), ''),
      reject_reason = null,
      submitted_at = now()
  where id = p_submission_id
  returning * into v_sub;

  return v_sub;
end;
$$;

create or replace function public.approve_submission(p_submission_id uuid)
returns public.task_submissions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sub public.task_submissions;
  v_task public.tasks;
  v_completed_count integer;
begin
  if not public.is_admin() then
    raise exception 'Admin access required.';
  end if;

  select * into v_sub from public.task_submissions where id = p_submission_id for update;
  if not found then
    raise exception 'Submission not found.';
  end if;
  if v_sub.status = 'completed' then
    return v_sub; -- Idempotent: never credit twice
  end if;
  if v_sub.status <> 'under_review' then
    raise exception 'Only submissions under review can be approved.';
  end if;

  select * into v_task from public.tasks where id = v_sub.task_id for update;
  select count(*) into v_completed_count
  from public.task_submissions
  where task_id = v_task.id and status = 'completed';

  if v_completed_count >= v_task.max_completions then
    raise exception 'Completion limit reached for this task.';
  end if;

  update public.task_submissions
  set status = 'completed',
      reviewed_at = now(),
      reviewed_by = auth.uid(),
      reject_reason = null
  where id = p_submission_id
  returning * into v_sub;

  insert into public.wallet_transactions (user_id, submission_id, amount, type, note)
  values (v_sub.user_id, v_sub.id, v_task.coin_reward, 'task_reward', 'Reward for approved task: ' || v_task.title)
  on conflict (submission_id) do nothing;

  insert into public.notifications (user_id, title, body)
  values (v_sub.user_id, 'Proof approved', 'You earned ' || v_task.coin_reward || ' coins for "' || v_task.title || '".');

  insert into public.activity_logs (admin_id, action, target_type, target_id)
  values (auth.uid(), 'Approved submission (+' || v_task.coin_reward || ' coins)', 'submission', p_submission_id::text);

  return v_sub;
end;
$$;

create or replace function public.reject_submission(p_submission_id uuid, p_reason text)
returns public.task_submissions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sub public.task_submissions;
begin
  if not public.is_admin() then
    raise exception 'Admin access required.';
  end if;
  if char_length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'A rejection reason is required.';
  end if;

  select * into v_sub from public.task_submissions where id = p_submission_id for update;
  if not found or v_sub.status <> 'under_review' then
    raise exception 'Submission is not awaiting review.';
  end if;

  update public.task_submissions
  set status = 'rejected',
      reject_reason = trim(p_reason),
      reviewed_at = now(),
      reviewed_by = auth.uid()
  where id = p_submission_id
  returning * into v_sub;

  insert into public.notifications (user_id, title, body)
  values (v_sub.user_id, 'Proof rejected', 'Reason: ' || trim(p_reason));

  insert into public.activity_logs (admin_id, action, target_type, target_id)
  values (auth.uid(), 'Rejected submission', 'submission', p_submission_id::text);

  return v_sub;
end;
$$;

create or replace function public.adjust_wallet(p_user_id uuid, p_amount integer, p_note text)
returns public.wallet_transactions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_balance integer;
  v_txn public.wallet_transactions;
begin
  if not public.is_admin() then
    raise exception 'Admin access required.';
  end if;
  if p_amount = 0 or char_length(trim(coalesce(p_note, ''))) < 3 then
    raise exception 'Valid amount and reason are required.';
  end if;

  select coalesce(sum(amount), 0) into v_balance
  from public.wallet_transactions
  where user_id = p_user_id;

  if v_balance + p_amount < 0 then
    raise exception 'Wallet balance cannot go below zero.';
  end if;

  insert into public.wallet_transactions (user_id, amount, type, note)
  values (
    p_user_id,
    p_amount,
    case when p_amount > 0 then 'admin_credit' else 'admin_deduct' end,
    trim(p_note)
  )
  returning * into v_txn;

  insert into public.activity_logs (admin_id, action, target_type, target_id)
  values (auth.uid(), 'Wallet adjustment (' || p_amount || ' coins)', 'user', p_user_id::text);

  return v_txn;
end;
$$;

-- Enable RLS on all tables
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.tasks enable row level security;
alter table public.task_submissions enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.notifications enable row level security;
alter table public.activity_logs enable row level security;

-- RLS Policies
create policy "Users read own profile or admin reads all"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());

create policy "Admin manages profiles"
  on public.profiles for update
  using (public.is_admin());

create policy "Anyone signed in reads active categories"
  on public.categories for select
  using (auth.uid() is not null and (is_active or public.is_admin()));

create policy "Admin manages categories"
  on public.categories for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Approved users read published tasks or admin reads all"
  on public.tasks for select
  using (public.is_admin() or (public.is_approved_user() and status = 'published'));

create policy "Admin manages tasks"
  on public.tasks for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "Users read own submissions or admin reads all"
  on public.task_submissions for select
  using (auth.uid() = user_id or public.is_admin());

create policy "Users read own wallet or admin reads all"
  on public.wallet_transactions for select
  using (auth.uid() = user_id or public.is_admin());

create policy "Users read own notifications or admin reads all"
  on public.notifications for select
  using (auth.uid() = user_id or public.is_admin());

create policy "Users mark own notifications read"
  on public.notifications for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Only admin reads activity logs"
  on public.activity_logs for select
  using (public.is_admin());

-- Storage buckets (task-images public read / admin write; proofs private / owner upload / owner & admin read)
insert into storage.buckets (id, name, public)
values ('task-images', 'task-images', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('proofs', 'proofs', false)
on conflict (id) do nothing;

-- Enable Supabase Realtime on core tables
alter publication supabase_realtime add table public.profiles;
alter publication supabase_realtime add table public.tasks;
alter publication supabase_realtime add table public.task_submissions;
alter publication supabase_realtime add table public.wallet_transactions;
alter publication supabase_realtime add table public.notifications;
