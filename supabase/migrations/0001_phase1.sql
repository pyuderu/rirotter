-- =====================================================================
-- Rirotter Phase 1
-- Supabase SQL Editor に貼り付けて実行（または supabase db push）。
--
-- 設計方針
--  * 管理者は「ログイン中ユーザーの Google 認証済みメールが固定の管理者
--    アドレスと一致するか」を DB 側 (is_admin) で判定する。
--    "最初の登録者が管理者" 方式や、role カラムは存在しないため、
--    一般ユーザーが自分の権限を書き換える経路がそもそも無い。
--  * クライアントからのテーブル直接書き込みは最小限の列だけ許可し、
--    ユーザー名設定・BAN は SECURITY DEFINER の関数経由のみ。
--  * service_role キーはアプリで使わない。
-- =====================================================================

-- ---------------------------------------------------------------
-- 管理者判定
-- ---------------------------------------------------------------
-- 管理者メールを変更する場合は、この2つの関数内の文字列を差し替える。

create or replace function public.is_admin_user(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    where u.id = uid
      and u.email_confirmed_at is not null
      and lower(u.email) = 'mizu1null@gmail.com'
      and exists (
        select 1
        from auth.identities i
        where i.user_id = u.id
          and i.provider = 'google'
          and lower(i.identity_data ->> 'email') = 'mizu1null@gmail.com'
      )
  );
$$;

-- 内部用: 誰にも直接は実行させない（他の SECURITY DEFINER 関数経由のみ）
revoke all on function public.is_admin_user(uuid) from public, anon, authenticated;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.is_admin_user(auth.uid()), false);
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  username     text unique,
  display_name text not null default '' check (char_length(display_name) <= 50),
  avatar_url   text,
  is_banned    boolean not null default false,
  created_at   timestamptz not null default now(),
  -- 小文字英数字とアンダースコアのみ・3〜15文字（小文字固定なので大文字小文字の重複も不可）
  constraint profiles_username_format
    check (username is null or username ~ '^[a-z0-9_]{3,15}$')
);

alter table public.profiles enable row level security;

-- Google ログイン直後に profiles 行を自動作成（username は未設定）
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 50),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ログイン済みユーザーはプロフィールを閲覧可。直接の insert/update/delete は不可。
create policy "profiles_select_authenticated"
  on public.profiles for select
  to authenticated
  using (true);

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;

-- 有効ユーザー判定（BANされておらず、ユーザー名設定済み）
create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and not p.is_banned
      and p.username is not null
  );
$$;

revoke all on function public.is_active_user() from public, anon;
grant execute on function public.is_active_user() to authenticated;

-- ---------------------------------------------------------------
-- ユーザー名設定（初回のみ）
-- ---------------------------------------------------------------
create or replace function public.set_username(new_username text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uname text := lower(btrim(coalesce(new_username, '')));
  reserved text[] := array[
    'admin', 'administrator', 'root', 'system', 'support', 'help', 'rirotter',
    'official', 'moderator', 'mod', 'staff', 'null', 'undefined', 'api',
    'login', 'logout', 'settings', 'home', 'about'
  ];
  me public.profiles;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;

  select * into me from public.profiles where id = auth.uid() for update;
  if not found then
    raise exception 'profile_not_found';
  end if;
  if me.is_banned then
    raise exception 'banned';
  end if;
  if me.username is not null then
    raise exception 'username_already_set';
  end if;
  if uname !~ '^[a-z0-9_]{3,15}$' then
    raise exception 'invalid_username';
  end if;
  if uname = any (reserved) then
    raise exception 'reserved_username';
  end if;

  begin
    update public.profiles set username = uname where id = auth.uid();
  exception when unique_violation then
    raise exception 'username_taken';
  end;
end;
$$;

revoke all on function public.set_username(text) from public, anon;
grant execute on function public.set_username(text) to authenticated;

-- ---------------------------------------------------------------
-- posts
-- ---------------------------------------------------------------
-- 将来: reply_to_id / media / visibility などは列追加で拡張する。
create table public.posts (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  content    text not null
             check (char_length(content) <= 280 and char_length(btrim(content)) >= 1),
  created_at timestamptz not null default now()
);

create index posts_created_at_idx on public.posts (created_at desc, id desc);
create index posts_user_id_created_at_idx on public.posts (user_id, created_at desc);

alter table public.posts enable row level security;

revoke all on public.posts from anon, authenticated;
grant select on public.posts to authenticated;
-- 挿入できる列を限定（id / created_at をクライアントに指定させない）
grant insert (user_id, content) on public.posts to authenticated;
grant delete on public.posts to authenticated;

-- 閲覧: BANユーザーの投稿は非表示、BANされた本人も閲覧不可（管理者は全て閲覧可）
create policy "posts_select"
  on public.posts for select
  to authenticated
  using (
    public.is_admin()
    or (
      exists (
        select 1 from public.profiles p
        where p.id = posts.user_id and not p.is_banned
      )
      and not exists (
        select 1 from public.profiles me
        where me.id = auth.uid() and me.is_banned
      )
    )
  );

-- 投稿: 自分名義のみ、有効ユーザーのみ
create policy "posts_insert_own"
  on public.posts for insert
  to authenticated
  with check (user_id = auth.uid() and public.is_active_user());

-- 削除: 自分の投稿、または管理者は全投稿
create policy "posts_delete_own_or_admin"
  on public.posts for delete
  to authenticated
  using (
    (user_id = auth.uid() and public.is_active_user())
    or public.is_admin()
  );

-- update ポリシーは作らない = 投稿の編集は不可（Phase 1）

-- ---------------------------------------------------------------
-- 管理者によるBAN / BAN解除
-- ---------------------------------------------------------------
create or replace function public.admin_set_ban(target uuid, banned boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden';
  end if;
  if target = auth.uid() or public.is_admin_user(target) then
    raise exception 'cannot_ban_admin';
  end if;

  update public.profiles set is_banned = banned where id = target;
  if not found then
    raise exception 'user_not_found';
  end if;
end;
$$;

revoke all on function public.admin_set_ban(uuid, boolean) from public, anon;
grant execute on function public.admin_set_ban(uuid, boolean) to authenticated;
