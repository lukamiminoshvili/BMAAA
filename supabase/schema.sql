-- BMA | Supabase Schema & RLS Migration (idempotent, non-destructive)
-- Run in Supabase SQL Editor to ensure profiles, post fields, auth sync trigger, and RLS policies match the app.

create extension if not exists pgcrypto;

-- 1. Profiles table synced with auth.users
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default 'მომხმარებელი',
  location text not null default '',
  avatar text not null default '',
  phone text not null default '',
  facebook text not null default '',
  instagram text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists name text not null default 'მომხმარებელი';
alter table public.profiles add column if not exists location text not null default '';
alter table public.profiles add column if not exists avatar text not null default '';
alter table public.profiles add column if not exists phone text not null default '';
alter table public.profiles add column if not exists facebook text not null default '';
alter table public.profiles add column if not exists instagram text not null default '';
alter table public.profiles add column if not exists created_at timestamptz not null default now();
alter table public.profiles add column if not exists updated_at timestamptz not null default now();

-- Auto-sync new auth.users sign-ups into public.profiles
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, location, avatar)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'მომხმარებელი'),
    coalesce(trim(new.raw_user_meta_data ->> 'location'), ''),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'avatar'), ''), nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), ''), '')
  )
  on conflict (id) do update
    set name = case when excluded.name <> '' then excluded.name else public.profiles.name end,
        location = case when excluded.location <> '' then excluded.location else public.profiles.location end,
        avatar = case when excluded.avatar <> '' then excluded.avatar else public.profiles.avatar end,
        updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Non-destructive posts column extensions for location, phone, ordered multi-media, and authenticated author binding
alter table public.posts add column if not exists user_id uuid references auth.users (id) on delete set null;
alter table public.posts add column if not exists author_id uuid references auth.users (id) on delete set null;
alter table public.posts add column if not exists location text not null default '';
alter table public.posts add column if not exists phone text not null default '';
alter table public.posts add column if not exists photos text[] default '{}';
alter table public.posts add column if not exists video_id text default '';
alter table public.posts add column if not exists video_urls text[] default '{}';
alter table public.posts add column if not exists media jsonb default '[]'::jsonb;
alter table public.posts add column if not exists author_name text default '';
alter table public.posts add column if not exists author_avatar text default '';
alter table public.posts add column if not exists lat double precision;
alter table public.posts add column if not exists lng double precision;
alter table public.posts add column if not exists formatted_address text not null default '';
alter table public.posts add column if not exists is_closed boolean not null default false;
alter table public.posts add column if not exists closed_at timestamptz;

create index if not exists posts_status_created_idx on public.posts (status, created_at desc);
create index if not exists posts_category_status_idx on public.posts (category, status);
create index if not exists posts_location_idx on public.posts (lower(location));
create index if not exists posts_author_id_idx on public.posts (author_id);
create index if not exists posts_user_id_idx on public.posts (user_id);
create index if not exists posts_is_closed_idx on public.posts (is_closed);

-- 3. RLS Policies
alter table public.profiles enable row level security;
alter table public.posts enable row level security;

-- Helper for moderator check
create or replace function public.is_bma_moderator()
returns boolean
language sql
stable
as $$
  select
    coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') in ('moderator', 'admin')
    or coalesce(auth.jwt() -> 'user_metadata' ->> 'role', '') in ('moderator', 'admin')
    or lower(coalesce(auth.jwt() ->> 'email', '')) = 'miminoshvililuka002@gmail.com';
$$;

-- Prevent non-moderators from self-approving posts or reassigning ownership on update
create or replace function public.protect_post_moderation_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.role() = 'authenticated' and not public.is_bma_moderator() then
    new.status := old.status;
    new.author_id := old.author_id;
    new.user_id := old.user_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_post_moderation_fields on public.posts;
create trigger trg_protect_post_moderation_fields
  before update on public.posts
  for each row execute function public.protect_post_moderation_fields();

-- Profiles policies
drop policy if exists "Profiles are publicly readable" on public.profiles;
create policy "Profiles are publicly readable"
  on public.profiles for select
  using (true);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Users can delete own profile" on public.profiles;
create policy "Users can delete own profile"
  on public.profiles for delete
  using (auth.uid() = id);

-- Posts policies
drop policy if exists "Public can read approved posts" on public.posts;
create policy "Public can read approved posts"
  on public.posts for select
  using (
    status = 'approved'
    or (auth.uid() is not null and (auth.uid() = author_id or auth.uid() = user_id))
    or public.is_bma_moderator()
  );

drop policy if exists "Authenticated users can create posts bound to self" on public.posts;
create policy "Authenticated users can create posts bound to self"
  on public.posts for insert
  to authenticated
  with check (
    status = 'pending'
    and (author_id is null or author_id = auth.uid())
    and (user_id is null or user_id = auth.uid())
    and (author_id = auth.uid() or user_id = auth.uid())
  );

drop policy if exists "Moderators can update posts" on public.posts;
drop policy if exists "Owners and moderators can update posts" on public.posts;
create policy "Owners and moderators can update posts"
  on public.posts for update
  to authenticated
  using (
    auth.uid() = author_id
    or auth.uid() = user_id
    or public.is_bma_moderator()
  )
  with check (
    auth.uid() = author_id
    or auth.uid() = user_id
    or public.is_bma_moderator()
  );

drop policy if exists "Owners and moderators can delete posts" on public.posts;
create policy "Owners and moderators can delete posts"
  on public.posts for delete
  to authenticated
  using (
    auth.uid() = author_id
    or auth.uid() = user_id
    or public.is_bma_moderator()
  );

-- 4. Comments feature removed
-- Optional cleanup if an old comments table exists (uncomment only if you want to drop legacy data):
-- drop table if exists public.comments;

-- 5. Permanent self-service account deletion RPC (strictly scoped to auth.uid())
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  delete from public.posts
  where author_id = v_uid or user_id = v_uid;

  delete from public.profiles
  where id = v_uid;

  -- Deleting auth.users cascades active sessions, refresh tokens, and identities.
  delete from auth.users
  where id = v_uid;
end;
$$;

revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;
