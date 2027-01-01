-- ============================================================
-- WIKASITHA PRE SCHOOL — Supabase setup
-- Run ONCE: Supabase dashboard > SQL Editor > New query > paste > Run
-- Safe to re-run (uses IF NOT EXISTS / DROP POLICY IF EXISTS).
-- ============================================================

-- ---------- ADMINS ----------
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz default now()
);
alter table public.admins enable row level security;

create or replace function public.is_admin() returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

drop policy if exists "admins read own row" on public.admins;
create policy "admins read own row" on public.admins for select to authenticated using (user_id = auth.uid());

-- ---------- TABLES ----------
create table if not exists public.gallery (
  id uuid primary key default gen_random_uuid(),
  caption text default '',
  album text default 'General',
  image_path text not null,
  image_url text not null,
  published boolean not null default true,
  featured boolean not null default false,
  created_at timestamptz default now()
);
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text default '',
  event_date date not null,
  tag text default 'All Ages',
  emoji text default '🎉',
  poster_path text,
  poster_url text,
  published boolean not null default true,
  created_at timestamptz default now()
);
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text default '',
  published boolean not null default true,
  created_at timestamptz default now()
);
create table if not exists public.teachers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role text default '',
  experience text default '',
  motto text default '',
  photo_path text,
  photo_url text,
  accent text default 'purple2',
  sort_order int default 0,
  published boolean not null default true,
  created_at timestamptz default now()
);
create table if not exists public.site_settings (
  key text primary key,
  value text default '',
  updated_at timestamptz default now()
);
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) <= 120),
  phone text not null check (char_length(phone) <= 40),
  email text check (char_length(email) <= 200),
  child_name text check (char_length(child_name) <= 120),
  child_age text check (char_length(child_age) <= 40),
  message text check (char_length(message) <= 3000),
  is_read boolean not null default false,
  created_at timestamptz default now()
);

-- ---------- ROW LEVEL SECURITY ----------
alter table public.gallery enable row level security;
alter table public.events enable row level security;
alter table public.announcements enable row level security;
alter table public.teachers enable row level security;
alter table public.site_settings enable row level security;
alter table public.messages enable row level security;

do $$
declare t text;
begin
  foreach t in array array['gallery','events','announcements','teachers'] loop
    execute format('drop policy if exists "public read published" on public.%I', t);
    execute format('create policy "public read published" on public.%I for select to anon, authenticated using (published = true)', t);
    execute format('drop policy if exists "admin read all" on public.%I', t);
    execute format('create policy "admin read all" on public.%I for select to authenticated using (public.is_admin())', t);
    execute format('drop policy if exists "admin insert" on public.%I', t);
    execute format('create policy "admin insert" on public.%I for insert to authenticated with check (public.is_admin())', t);
    execute format('drop policy if exists "admin update" on public.%I', t);
    execute format('create policy "admin update" on public.%I for update to authenticated using (public.is_admin()) with check (public.is_admin())', t);
    execute format('drop policy if exists "admin delete" on public.%I', t);
    execute format('create policy "admin delete" on public.%I for delete to authenticated using (public.is_admin())', t);
  end loop;
end $$;

-- site settings: everyone reads, admin writes
drop policy if exists "settings read" on public.site_settings;
create policy "settings read" on public.site_settings for select to anon, authenticated using (true);
drop policy if exists "settings admin write" on public.site_settings;
create policy "settings admin write" on public.site_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- messages: public may ONLY insert; only admin can read/update/delete (private)
drop policy if exists "anyone can send message" on public.messages;
create policy "anyone can send message" on public.messages for insert to anon, authenticated with check (is_read = false);
drop policy if exists "admin read messages" on public.messages;
create policy "admin read messages" on public.messages for select to authenticated using (public.is_admin());
drop policy if exists "admin update messages" on public.messages;
create policy "admin update messages" on public.messages for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin delete messages" on public.messages;
create policy "admin delete messages" on public.messages for delete to authenticated using (public.is_admin());

-- ---------- STORAGE (public-read bucket, admin-only writes) ----------
insert into storage.buckets (id, name, public) values ('media','media', true)
on conflict (id) do update set public = true;

drop policy if exists "media public read" on storage.objects;
create policy "media public read" on storage.objects for select to anon, authenticated using (bucket_id = 'media');
drop policy if exists "media admin insert" on storage.objects;
create policy "media admin insert" on storage.objects for insert to authenticated with check (bucket_id = 'media' and public.is_admin());
drop policy if exists "media admin update" on storage.objects;
create policy "media admin update" on storage.objects for update to authenticated using (bucket_id = 'media' and public.is_admin());
drop policy if exists "media admin delete" on storage.objects;
create policy "media admin delete" on storage.objects for delete to authenticated using (bucket_id = 'media' and public.is_admin());

-- ---------- REALTIME (optional live updates) ----------
do $$
declare t text;
begin
  foreach t in array array['gallery','events','announcements','teachers','site_settings'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null; end;
  end loop;
end $$;

-- ---------- STEP 2 (do AFTER creating your admin user) ----------
-- 1) Supabase dashboard > Authentication > Users > Add user (email + password, tick "Auto confirm").
-- 2) Authentication > Providers/Settings: turn OFF "Allow new users to sign up".
-- 3) Replace the email below with yours and run this line:
--    insert into public.admins (user_id) select id from auth.users where email = 'preschoolvikasitha@gmail.com' on conflict do nothing;
