-- StudyFlash database schema.
-- Paste this file into the Supabase SQL editor and run it. Safe to run again.

-- Tables ---------------------------------------------------------------------
-- The composite foreign keys (…, user_id) guarantee that a row can only point
-- to a parent that belongs to the same user.

create table if not exists public.modules (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  description text not null default '' check (char_length(description) <= 2000),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table if not exists public.module_pdfs (
  id uuid primary key,
  module_id uuid not null,
  user_id uuid not null default auth.uid(),
  name text not null check (char_length(name) between 1 and 255),
  path text not null unique,
  check (starts_with(path, user_id::text || '/')),
  foreign key (module_id, user_id) references public.modules (id, user_id) on delete cascade
);

create table if not exists public.cards (
  id uuid primary key,
  module_id uuid not null,
  user_id uuid not null default auth.uid(),
  position integer not null,
  front text not null check (char_length(front) <= 5000),
  back text not null check (char_length(back) <= 10000),
  source_file text,
  source_page integer check (source_page > 0),
  bullet_points boolean not null default false,
  front_bullet_points boolean not null default false,
  icon text,
  image_query text check (char_length(image_query) <= 200),
  hidden boolean not null default false,
  unique (id, user_id),
  foreign key (module_id, user_id) references public.modules (id, user_id) on delete cascade
);

create table if not exists public.progress (
  card_id uuid primary key,
  module_id uuid not null,
  user_id uuid not null default auth.uid(),
  repetitions integer not null check (repetitions >= 0),
  ease_factor numeric(4, 2) not null check (ease_factor between 1.3 and 4),
  interval_days integer not null check (interval_days >= 0),
  next_review date not null,
  tag text not null check (tag in ('sehr_schwer', 'schwer', 'mittel', 'einfach')),
  last_reviewed timestamptz not null,
  foreign key (card_id, user_id) references public.cards (id, user_id) on delete cascade
);

-- One row per rating, for the statistics. It outlives deleted cards.
create table if not exists public.reviews (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  card_id uuid,
  rating smallint not null check (rating between 1 and 4),
  day date not null,
  reviewed_at timestamptz not null,
  foreign key (card_id, user_id) references public.cards (id, user_id)
    on delete set null (card_id)
);

create index if not exists modules_user_idx on public.modules (user_id);
create index if not exists module_pdfs_module_idx on public.module_pdfs (module_id);
create index if not exists cards_module_idx on public.cards (module_id, position);
create index if not exists progress_module_idx on public.progress (module_id);
create index if not exists reviews_user_day_idx on public.reviews (user_id, day);
create index if not exists reviews_card_idx on public.reviews (card_id);

-- Access control: signed-in users reach their own rows, nobody else anything.

do $$
declare
  table_name text;
begin
  foreach table_name in array array['modules', 'module_pdfs', 'cards', 'progress', 'reviews'] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('drop policy if exists "own rows" on public.%I', table_name);
    execute format(
      'create policy "own rows" on public.%I for all to authenticated
         using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()))',
      table_name
    );
    execute format('revoke all on public.%I from anon, authenticated', table_name);
    execute format('grant select, insert, update, delete on public.%I to authenticated', table_name);
  end loop;
end $$;

-- security_invoker: the view applies the row level security of the caller.
create or replace view public.study_days with (security_invoker = true) as
  select
    day,
    count(*)::int as reviews,
    count(*) filter (where rating >= 3)::int as correct
  from public.reviews
  group by day;

revoke all on public.study_days from anon, authenticated;
grant select on public.study_days to authenticated;

-- Functions (run with the rights of the caller) ------------------------------

-- Replaces the cards of a module in one transaction. Cards keep their id and
-- therefore their learning progress; hidden cards stay hidden.
create or replace function public.replace_cards(p_module_id uuid, p_cards jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.cards
  where module_id = p_module_id
    and id not in (select (card ->> 'id')::uuid from jsonb_array_elements(p_cards) as card);

  insert into public.cards (
    id, module_id, position, front, back, source_file, source_page,
    bullet_points, front_bullet_points, icon, image_query
  )
  select
    (card ->> 'id')::uuid,
    p_module_id,
    ordinality - 1,
    card ->> 'front',
    card ->> 'back',
    card ->> 'sourceFile',
    (card ->> 'sourcePage')::int,
    coalesce((card ->> 'bulletPoints')::boolean, false),
    coalesce((card ->> 'frontBulletPoints')::boolean, false),
    card ->> 'icon',
    card ->> 'imageQuery'
  from jsonb_array_elements(p_cards) with ordinality as list(card, ordinality)
  on conflict (id) do update set
    position = excluded.position,
    front = excluded.front,
    back = excluded.back,
    source_file = excluded.source_file,
    source_page = excluded.source_page,
    bullet_points = excluded.bullet_points,
    front_bullet_points = excluded.front_bullet_points,
    icon = excluded.icon,
    image_query = excluded.image_query;
end $$;

-- Stores a rating. Safe to send twice, and an older rating (sent late by an
-- offline device) never overwrites a newer one.
create or replace function public.save_review(
  p_review_id uuid,
  p_card_id uuid,
  p_rating smallint,
  p_day date,
  p_reviewed_at timestamptz,
  p_repetitions int,
  p_ease_factor numeric,
  p_interval_days int,
  p_next_review date,
  p_tag text
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_module_id uuid;
begin
  -- Row level security: only finds the caller's own cards.
  select module_id into v_module_id from public.cards where id = p_card_id;
  if v_module_id is null then
    return;
  end if;

  insert into public.reviews (id, card_id, rating, day, reviewed_at)
  values (p_review_id, p_card_id, p_rating, p_day, p_reviewed_at)
  on conflict (id) do update set rating = excluded.rating, reviewed_at = excluded.reviewed_at;

  insert into public.progress as current (
    card_id, module_id, repetitions, ease_factor, interval_days, next_review, tag, last_reviewed
  )
  values (
    p_card_id, v_module_id, p_repetitions, p_ease_factor, p_interval_days, p_next_review,
    p_tag, p_reviewed_at
  )
  on conflict (card_id) do update set
    repetitions = excluded.repetitions,
    ease_factor = excluded.ease_factor,
    interval_days = excluded.interval_days,
    next_review = excluded.next_review,
    tag = excluded.tag,
    last_reviewed = excluded.last_reviewed
  where current.last_reviewed <= excluded.last_reviewed;
end $$;

revoke execute on function public.replace_cards(uuid, jsonb) from public, anon;
grant execute on function public.replace_cards(uuid, jsonb) to authenticated;
revoke execute on function
  public.save_review(uuid, uuid, smallint, date, timestamptz, int, numeric, int, date, text)
  from public, anon;
grant execute on function
  public.save_review(uuid, uuid, smallint, date, timestamptz, int, numeric, int, date, text)
  to authenticated;

-- PDF storage: private bucket, one folder per user ---------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pdfs', 'pdfs', false, 52428800, array['application/pdf'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "studyflash own pdfs" on storage.objects;
create policy "studyflash own pdfs" on storage.objects for all to authenticated
  using (bucket_id = 'pdfs' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'pdfs' and (storage.foldername(name))[1] = (select auth.uid())::text);
