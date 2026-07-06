-- Run this once in the Supabase SQL editor for this project.
create extension if not exists pgcrypto;

create table if not exists public.qa_entries (
  id uuid primary key default gen_random_uuid(),
  question text not null check (char_length(trim(question)) > 0),
  answer text not null check (char_length(trim(answer)) > 0),
  keywords text[] not null default '{}',
  status text not null default 'draft' check (status in ('draft', 'approved', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  approved_at timestamptz
);

create table if not exists public.question_logs (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  matched_qa_id uuid references public.qa_entries(id) on delete set null,
  confidence numeric(5,4),
  answered boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.unanswered_questions (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  normalized_question text not null,
  occurrence_count integer not null default 1,
  status text not null default 'open' check (status in ('open', 'resolved')),
  first_asked_at timestamptz not null default now(),
  last_asked_at timestamptz not null default now(),
  unique (normalized_question)
);

create index if not exists qa_entries_status_idx on public.qa_entries(status);
create index if not exists qa_entries_updated_at_idx on public.qa_entries(updated_at desc);
create index if not exists question_logs_created_at_idx on public.question_logs(created_at desc);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  if new.status = 'approved' and old.status is distinct from 'approved' then
    new.approved_at = now();
  elsif new.status <> 'approved' then
    new.approved_at = null;
  end if;
  return new;
end;
$$;

drop trigger if exists qa_entries_set_updated_at on public.qa_entries;
create trigger qa_entries_set_updated_at
before update on public.qa_entries
for each row execute function public.set_updated_at();

create or replace function public.queue_unanswered(p_question text, p_normalized text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.unanswered_questions (question, normalized_question)
  values (p_question, p_normalized)
  on conflict (normalized_question) do update
    set occurrence_count = unanswered_questions.occurrence_count + 1,
        question = excluded.question,
        last_asked_at = now(),
        status = 'open';
end;
$$;

alter table public.qa_entries enable row level security;
alter table public.question_logs enable row level security;
alter table public.unanswered_questions enable row level security;

-- MVP policies. Add authentication and restrict admin writes before production use.
drop policy if exists "Public can read QA entries" on public.qa_entries;
create policy "Public can read QA entries" on public.qa_entries for select using (true);
drop policy if exists "Public can manage QA entries" on public.qa_entries;
create policy "Public can manage QA entries" on public.qa_entries for all using (true) with check (true);
drop policy if exists "Public can log questions" on public.question_logs;
create policy "Public can log questions" on public.question_logs for insert with check (true);
drop policy if exists "Public can view unanswered" on public.unanswered_questions;
create policy "Public can view unanswered" on public.unanswered_questions for select using (true);
drop policy if exists "Public can manage unanswered" on public.unanswered_questions;
create policy "Public can manage unanswered" on public.unanswered_questions for all using (true) with check (true);
grant execute on function public.queue_unanswered(text, text) to anon, authenticated;

notify pgrst, 'reload schema';
