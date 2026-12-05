-- =====================================================================
-- Rirotter Phase 2
-- Supabase SQL Editor に貼り付けて実行（0001 の後）。
--
-- 方針
--  * 既存テーブルは「列追加」だけ。既存データは削除・変換しない。
--  * 管理者判定は 0001 の is_admin() をそのまま使う（変更なし）。
--  * 新テーブルはすべて RLS 有効。anon には何も許可しない。
--  * 書き込みは「RLSで守られた直接 insert/delete」か「SECURITY DEFINER 関数」のみ。
--  * service_role キーは使わない。
-- =====================================================================

-- ---------------------------------------------------------------
-- 0. ヘルパー: ブロック関係の判定（呼び出し者 ⇔ other の双方向）
-- ---------------------------------------------------------------
create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint blocks_not_self check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id);

create or replace function public.blocked_with(other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks b
    where (b.blocker_id = auth.uid() and b.blocked_id = other)
       or (b.blocker_id = other and b.blocked_id = auth.uid())
  );
$$;
revoke all on function public.blocked_with(uuid) from public, anon;
grant execute on function public.blocked_with(uuid) to authenticated;

alter table public.blocks enable row level security;
revoke all on public.blocks from anon, authenticated;
grant select, delete on public.blocks to authenticated;
grant insert (blocker_id, blocked_id) on public.blocks to authenticated;

create policy "blocks_select_own" on public.blocks for select to authenticated
  using (blocker_id = auth.uid());
create policy "blocks_insert_own" on public.blocks for insert to authenticated
  with check (blocker_id = auth.uid() and blocked_id <> auth.uid() and public.is_active_user());
create policy "blocks_delete_own" on public.blocks for delete to authenticated
  using (blocker_id = auth.uid());

-- ---------------------------------------------------------------
-- 1. profiles: 自己紹介・所在地・ヘッダー画像
-- ---------------------------------------------------------------
alter table public.profiles
  add column bio        text not null default '',
  add column location   text not null default '',
  add column header_url text;

alter table public.profiles
  add constraint profiles_bio_len check (char_length(bio) <= 160),
  add constraint profiles_location_len check (char_length(location) <= 30);

-- プロフィール更新（直接 update は許可しない。0001 と同じ方針）
create or replace function public.update_profile(
  p_display_name text,
  p_bio text,
  p_location text,
  p_avatar_url text,
  p_header_url text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  me public.profiles;
  dn text := btrim(coalesce(p_display_name, ''));
  bi text := btrim(coalesce(p_bio, ''));
  lo text := btrim(coalesce(p_location, ''));
  url_re text;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select * into me from public.profiles where id = uid for update;
  if not found or me.is_banned or me.username is null then
    raise exception 'forbidden';
  end if;
  if char_length(dn) < 1 or char_length(dn) > 50 then raise exception 'invalid_display_name'; end if;
  if char_length(bi) > 160 then raise exception 'invalid_bio'; end if;
  if char_length(lo) > 30 then raise exception 'invalid_location'; end if;

  -- 画像URLは「自分のフォルダの公開ストレージURL」か、現在値のまま、か null のみ
  url_re := '^https?://[^/]+/storage/v1/object/public/media/' || uid::text || '/[A-Za-z0-9._-]{1,100}$';
  if p_avatar_url is not null and p_avatar_url is distinct from me.avatar_url
     and p_avatar_url !~ url_re then
    raise exception 'invalid_image';
  end if;
  if p_header_url is not null and p_header_url is distinct from me.header_url
     and p_header_url !~ url_re then
    raise exception 'invalid_image';
  end if;

  update public.profiles
     set display_name = dn, bio = bi, location = lo,
         avatar_url = p_avatar_url, header_url = p_header_url
   where id = uid;
end;
$$;
revoke all on function public.update_profile(text, text, text, text, text) from public, anon;
grant execute on function public.update_profile(text, text, text, text, text) to authenticated;

-- ---------------------------------------------------------------
-- 2. posts: 返信・引用・編集・カウンタ列
-- ---------------------------------------------------------------
alter table public.posts
  add column reply_to_id  uuid references public.posts (id) on delete cascade,
  add column quote_of_id  uuid references public.posts (id) on delete set null,
  add column is_quote     boolean not null default false,
  add column edited_at    timestamptz,
  add column like_count   integer not null default 0,
  add column repost_count integer not null default 0,
  add column reply_count  integer not null default 0,
  add column quote_count  integer not null default 0;

-- 旧 CHECK（本文1文字以上）は「画像のみ投稿」を禁じるので外し、
-- 280文字上限だけを残す。空本文は create_post 関数で（画像なしの場合のみ）拒否する。
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.posts'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%btrim%'
  loop
    execute format('alter table public.posts drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.posts
  add constraint posts_content_len check (char_length(content) <= 280),
  add constraint posts_not_reply_and_quote
    check (not (reply_to_id is not null and (quote_of_id is not null or is_quote)));

create index posts_reply_to_idx on public.posts (reply_to_id, created_at) where reply_to_id is not null;
create index posts_quote_of_idx on public.posts (quote_of_id) where quote_of_id is not null;
create index posts_top_level_idx on public.posts (created_at desc) where reply_to_id is null;

-- 投稿の作成は create_post() 経由のみにする（ブロック判定・画像検証・レート制限のため）
drop policy if exists "posts_insert_own" on public.posts;
revoke insert on public.posts from authenticated;

-- 閲覧: 0001 の条件 + ブロック関係（どちら向きでも）の投稿は非表示。管理者は全て閲覧可。
drop policy if exists "posts_select" on public.posts;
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
      and (posts.user_id = auth.uid() or not public.blocked_with(posts.user_id))
    )
  );
-- delete ポリシー(本人 or 管理者)は 0001 のまま。update は引き続き不可（編集は edit_post()）。

-- ---------------------------------------------------------------
-- 3. 画像 / 編集履歴
-- ---------------------------------------------------------------
create table public.post_media (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  path       text not null check (path ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,100}$'),
  sort_order smallint not null default 0 check (sort_order between 0 and 3),
  created_at timestamptz not null default now()
);
create index post_media_post_idx on public.post_media (post_id, sort_order);
create index post_media_user_idx on public.post_media (user_id, created_at desc);

alter table public.post_media enable row level security;
revoke all on public.post_media from anon, authenticated;
grant select on public.post_media to authenticated;
-- 見えない投稿の画像は見えない（posts の RLS がサブクエリにも効く）
create policy "post_media_select" on public.post_media for select to authenticated
  using (exists (select 1 from public.posts p where p.id = post_media.post_id));

create table public.post_edits (
  id        uuid primary key default gen_random_uuid(),
  post_id   uuid not null references public.posts (id) on delete cascade,
  content   text not null,           -- 編集「前」の本文
  edited_at timestamptz not null default now()
);
create index post_edits_post_idx on public.post_edits (post_id, edited_at desc);

alter table public.post_edits enable row level security;
revoke all on public.post_edits from anon, authenticated;
grant select on public.post_edits to authenticated;
create policy "post_edits_select" on public.post_edits for select to authenticated
  using (exists (select 1 from public.posts p where p.id = post_edits.post_id));

-- ---------------------------------------------------------------
-- 4. いいね / リポスト / ブックマーク / フォロー / ミュート
-- ---------------------------------------------------------------
create table public.likes (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  post_id    uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index likes_post_idx on public.likes (post_id);
create index likes_user_created_idx on public.likes (user_id, created_at desc);

create table public.reposts (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  post_id    uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index reposts_post_idx on public.reposts (post_id);
create index reposts_user_created_idx on public.reposts (user_id, created_at desc);

create table public.bookmarks (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  post_id    uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index bookmarks_user_created_idx on public.bookmarks (user_id, created_at desc);

create table public.follows (
  follower_id  uuid not null,
  following_id uuid not null,
  created_at   timestamptz not null default now(),
  primary key (follower_id, following_id),
  constraint follows_follower_id_fkey  foreign key (follower_id)  references public.profiles (id) on delete cascade,
  constraint follows_following_id_fkey foreign key (following_id) references public.profiles (id) on delete cascade,
  constraint follows_not_self check (follower_id <> following_id)
);
create index follows_following_idx on public.follows (following_id, created_at desc);
create index follows_follower_idx on public.follows (follower_id, created_at desc);

create table public.mutes (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  muted_id   uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, muted_id),
  constraint mutes_not_self check (user_id <> muted_id)
);

create table public.muted_words (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  word       text not null check (char_length(btrim(word)) between 1 and 50),
  created_at timestamptz not null default now()
);
create unique index muted_words_unique on public.muted_words (user_id, lower(word));

alter table public.likes       enable row level security;
alter table public.reposts     enable row level security;
alter table public.bookmarks   enable row level security;
alter table public.follows     enable row level security;
alter table public.mutes       enable row level security;
alter table public.muted_words enable row level security;

revoke all on public.likes, public.reposts, public.bookmarks, public.follows,
              public.mutes, public.muted_words from anon, authenticated;

-- likes: 閲覧・操作は本人のみ（他人のいいね一覧は見えない）。件数は posts.like_count で公開。
grant select, delete on public.likes to authenticated;
grant insert (user_id, post_id) on public.likes to authenticated;
create policy "likes_select_own" on public.likes for select to authenticated
  using (user_id = auth.uid());
create policy "likes_insert_own" on public.likes for insert to authenticated
  with check (
    user_id = auth.uid() and public.is_active_user()
    and exists (select 1 from public.posts p where p.id = likes.post_id)
  );
create policy "likes_delete_own" on public.likes for delete to authenticated
  using (user_id = auth.uid());

-- reposts: 公開情報（誰がリポストしたか）。操作は本人のみ。
grant select, delete on public.reposts to authenticated;
grant insert (user_id, post_id) on public.reposts to authenticated;
create policy "reposts_select_all" on public.reposts for select to authenticated using (true);
create policy "reposts_insert_own" on public.reposts for insert to authenticated
  with check (
    user_id = auth.uid() and public.is_active_user()
    and exists (select 1 from public.posts p where p.id = reposts.post_id)
  );
create policy "reposts_delete_own" on public.reposts for delete to authenticated
  using (user_id = auth.uid());

-- bookmarks: 完全に本人のみ（管理者も含め他人は読めない）
grant select, delete on public.bookmarks to authenticated;
grant insert (user_id, post_id) on public.bookmarks to authenticated;
create policy "bookmarks_select_own" on public.bookmarks for select to authenticated
  using (user_id = auth.uid());
create policy "bookmarks_insert_own" on public.bookmarks for insert to authenticated
  with check (
    user_id = auth.uid() and public.is_active_user()
    and exists (select 1 from public.posts p where p.id = bookmarks.post_id)
  );
create policy "bookmarks_delete_own" on public.bookmarks for delete to authenticated
  using (user_id = auth.uid());

-- follows: フォロー関係は公開。操作は本人のみ。ブロック関係・BAN相手には不可。
grant select, delete on public.follows to authenticated;
grant insert (follower_id, following_id) on public.follows to authenticated;
create policy "follows_select_all" on public.follows for select to authenticated using (true);
create policy "follows_insert_own" on public.follows for insert to authenticated
  with check (
    follower_id = auth.uid() and following_id <> auth.uid()
    and public.is_active_user()
    and not public.blocked_with(following_id)
    and exists (select 1 from public.profiles t where t.id = following_id and not t.is_banned and t.username is not null)
  );
create policy "follows_delete_own" on public.follows for delete to authenticated
  using (follower_id = auth.uid());

-- mutes / muted_words: 本人のみ
grant select, delete on public.mutes to authenticated;
grant insert (user_id, muted_id) on public.mutes to authenticated;
create policy "mutes_select_own" on public.mutes for select to authenticated using (user_id = auth.uid());
create policy "mutes_insert_own" on public.mutes for insert to authenticated
  with check (user_id = auth.uid() and muted_id <> auth.uid() and public.is_active_user());
create policy "mutes_delete_own" on public.mutes for delete to authenticated using (user_id = auth.uid());

grant select, delete on public.muted_words to authenticated;
grant insert (user_id, word) on public.muted_words to authenticated;
create policy "muted_words_select_own" on public.muted_words for select to authenticated
  using (user_id = auth.uid());
create policy "muted_words_insert_own" on public.muted_words for insert to authenticated
  with check (
    user_id = auth.uid() and public.is_active_user()
    and (select count(*) from public.muted_words w where w.user_id = auth.uid()) < 100
  );
create policy "muted_words_delete_own" on public.muted_words for delete to authenticated
  using (user_id = auth.uid());

-- ブロックしたらフォロー関係を双方向で解除
create or replace function public.trg_block_cleanup()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.follows
   where (follower_id = new.blocker_id and following_id = new.blocked_id)
      or (follower_id = new.blocked_id and following_id = new.blocker_id);
  return new;
end;
$$;
revoke all on function public.trg_block_cleanup() from public, anon, authenticated;
create trigger blocks_cleanup after insert on public.blocks
  for each row execute function public.trg_block_cleanup();

-- ---------------------------------------------------------------
-- 5. 通知
-- ---------------------------------------------------------------
create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,  -- 受信者
  actor_id   uuid not null references public.profiles (id) on delete cascade,  -- 行動した人
  type       text not null check (type in ('like', 'reply', 'quote', 'repost', 'follow')),
  post_id    uuid references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at    timestamptz
);
create index notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;   -- 既読化のみ
create policy "notifications_select_own" on public.notifications for select to authenticated
  using (user_id = auth.uid());
create policy "notifications_update_own" on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
-- insert / delete はトリガー（SECURITY DEFINER）のみ

-- ---------------------------------------------------------------
-- 6. トリガー: カウンタ更新 + 通知生成
-- ---------------------------------------------------------------
create or replace function public.trg_like_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare author uuid;
begin
  if tg_op = 'INSERT' then
    update public.posts set like_count = like_count + 1 where id = new.post_id returning user_id into author;
    if author is not null and author <> new.user_id then
      insert into public.notifications (user_id, actor_id, type, post_id)
      values (author, new.user_id, 'like', new.post_id);
    end if;
    return new;
  end if;
  update public.posts set like_count = greatest(like_count - 1, 0) where id = old.post_id;
  delete from public.notifications where actor_id = old.user_id and type = 'like' and post_id = old.post_id;
  return old;
end;
$$;
revoke all on function public.trg_like_change() from public, anon, authenticated;
create trigger likes_change after insert or delete on public.likes
  for each row execute function public.trg_like_change();

create or replace function public.trg_repost_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare author uuid;
begin
  if tg_op = 'INSERT' then
    update public.posts set repost_count = repost_count + 1 where id = new.post_id returning user_id into author;
    if author is not null and author <> new.user_id then
      insert into public.notifications (user_id, actor_id, type, post_id)
      values (author, new.user_id, 'repost', new.post_id);
    end if;
    return new;
  end if;
  update public.posts set repost_count = greatest(repost_count - 1, 0) where id = old.post_id;
  delete from public.notifications where actor_id = old.user_id and type = 'repost' and post_id = old.post_id;
  return old;
end;
$$;
revoke all on function public.trg_repost_change() from public, anon, authenticated;
create trigger reposts_change after insert or delete on public.reposts
  for each row execute function public.trg_repost_change();

create or replace function public.trg_follow_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, actor_id, type)
    values (new.following_id, new.follower_id, 'follow');
    return new;
  end if;
  delete from public.notifications
   where user_id = old.following_id and actor_id = old.follower_id and type = 'follow';
  return old;
end;
$$;
revoke all on function public.trg_follow_change() from public, anon, authenticated;
create trigger follows_change after insert or delete on public.follows
  for each row execute function public.trg_follow_change();

create or replace function public.trg_post_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare author uuid;
begin
  if tg_op = 'INSERT' then
    if new.reply_to_id is not null then
      update public.posts set reply_count = reply_count + 1 where id = new.reply_to_id returning user_id into author;
      if author is not null and author <> new.user_id then
        insert into public.notifications (user_id, actor_id, type, post_id)
        values (author, new.user_id, 'reply', new.id);
      end if;
    elsif new.quote_of_id is not null then
      update public.posts set quote_count = quote_count + 1 where id = new.quote_of_id returning user_id into author;
      if author is not null and author <> new.user_id then
        insert into public.notifications (user_id, actor_id, type, post_id)
        values (author, new.user_id, 'quote', new.id);
      end if;
    end if;
    return new;
  end if;
  -- DELETE
  if old.reply_to_id is not null then
    update public.posts set reply_count = greatest(reply_count - 1, 0) where id = old.reply_to_id;
  elsif old.quote_of_id is not null then
    update public.posts set quote_count = greatest(quote_count - 1, 0) where id = old.quote_of_id;
  end if;
  return old;
end;
$$;
revoke all on function public.trg_post_change() from public, anon, authenticated;
create trigger posts_change after insert or delete on public.posts
  for each row execute function public.trg_post_change();

-- ---------------------------------------------------------------
-- 7. 投稿の作成 / 編集（SECURITY DEFINER）
-- ---------------------------------------------------------------
create or replace function public.create_post(
  p_content  text,
  p_reply_to uuid default null,
  p_quote_of uuid default null,
  p_media    text[] default '{}'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  c text := btrim(replace(coalesce(p_content, ''), E'\r\n', E'\n'));
  media text[] := coalesce(p_media, '{}');
  target uuid := coalesce(p_reply_to, p_quote_of);
  new_id uuid;
  i int;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if not public.is_active_user() then raise exception 'forbidden'; end if;

  if char_length(c) > 280 then raise exception 'too_long'; end if;
  if array_length(media, 1) > 4 then raise exception 'too_many_media'; end if;
  if char_length(c) = 0 and coalesce(array_length(media, 1), 0) = 0 then
    raise exception 'empty';
  end if;
  if p_reply_to is not null and p_quote_of is not null then raise exception 'invalid_target'; end if;

  -- レート制限: 10分に30件まで
  if (select count(*) from public.posts where user_id = uid and created_at > now() - interval '10 minutes') >= 30 then
    raise exception 'rate_limited';
  end if;

  -- 返信/引用先: 存在し、BANされておらず、ブロック関係がないこと
  if target is not null then
    if not exists (
      select 1 from public.posts t join public.profiles a on a.id = t.user_id
      where t.id = target and not a.is_banned
        and (t.user_id = uid or not public.blocked_with(t.user_id))
    ) then
      raise exception 'target_unavailable';
    end if;
  end if;

  -- 画像: 自分のフォルダ配下かつ実在するストレージオブジェクトのみ
  for i in 1 .. coalesce(array_length(media, 1), 0) loop
    if media[i] !~ ('^' || uid::text || '/[A-Za-z0-9._-]{1,100}$') then
      raise exception 'invalid_media';
    end if;
    if not exists (select 1 from storage.objects o where o.bucket_id = 'media' and o.name = media[i]) then
      raise exception 'invalid_media';
    end if;
  end loop;

  insert into public.posts (user_id, content, reply_to_id, quote_of_id, is_quote)
  values (uid, c, p_reply_to, p_quote_of, p_quote_of is not null)
  returning id into new_id;

  for i in 1 .. coalesce(array_length(media, 1), 0) loop
    insert into public.post_media (post_id, user_id, path, sort_order)
    values (new_id, uid, media[i], i - 1);
  end loop;

  return new_id;
end;
$$;
revoke all on function public.create_post(text, uuid, uuid, text[]) from public, anon;
grant execute on function public.create_post(text, uuid, uuid, text[]) to authenticated;

-- 編集: 本人のみ。変更前の本文を post_edits に保存してから更新。
create or replace function public.edit_post(target uuid, new_content text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  p public.posts;
  c text := btrim(replace(coalesce(new_content, ''), E'\r\n', E'\n'));
  has_media boolean;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if not public.is_active_user() then raise exception 'forbidden'; end if;

  select * into p from public.posts where id = target and user_id = uid for update;
  if not found then raise exception 'not_found'; end if;

  if char_length(c) > 280 then raise exception 'too_long'; end if;
  select exists (select 1 from public.post_media m where m.post_id = target) into has_media;
  if char_length(c) = 0 and not has_media then raise exception 'empty'; end if;
  if c = p.content then return; end if;

  insert into public.post_edits (post_id, content) values (target, p.content);
  update public.posts set content = c, edited_at = now() where id = target;
end;
$$;
revoke all on function public.edit_post(uuid, text) from public, anon;
grant execute on function public.edit_post(uuid, text) to authenticated;

-- ---------------------------------------------------------------
-- 8. フィード / 検索 / トレンド / 通知取得（SECURITY INVOKER = RLS が効く）
-- ---------------------------------------------------------------
-- TL。scope = 'all' | 'following'。リポストは別行として activity_at 順に混ぜる。
create or replace function public.timeline_items(
  scope text default 'all',
  before_at timestamptz default null,
  lim int default 30
)
returns table (post_id uuid, activity_at timestamptz, reposter_id uuid)
language sql
stable
security invoker
set search_path = ''
as $$
  with items as (
    select p.id as post_id, p.created_at as activity_at, null::uuid as reposter_id,
           p.user_id as author_id, p.content
      from public.posts p
     where p.reply_to_id is null
    union all
    select p.id, r.created_at, r.user_id, p.user_id, p.content
      from public.reposts r
      join public.posts p on p.id = r.post_id
  )
  select i.post_id, i.activity_at, i.reposter_id
    from items i
   where (before_at is null or i.activity_at < before_at)
     and (
       scope <> 'following'
       or (i.reposter_id is null and (
             i.author_id = auth.uid()
             or exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.following_id = i.author_id)))
       or (i.reposter_id is not null and (
             i.reposter_id = auth.uid()
             or exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.following_id = i.reposter_id)))
     )
     and not exists (select 1 from public.mutes m where m.user_id = auth.uid() and m.muted_id = i.author_id)
     and (i.reposter_id is null or (
           not exists (select 1 from public.mutes m where m.user_id = auth.uid() and m.muted_id = i.reposter_id)
           and not public.blocked_with(i.reposter_id)
           and not exists (select 1 from public.profiles rp where rp.id = i.reposter_id and rp.is_banned)))
     and not exists (
           select 1 from public.muted_words w
            where w.user_id = auth.uid() and position(lower(w.word) in lower(i.content)) > 0)
   order by i.activity_at desc
   limit least(greatest(lim, 1), 100);
$$;
revoke all on function public.timeline_items(text, timestamptz, int) from public, anon;
grant execute on function public.timeline_items(text, timestamptz, int) to authenticated;

-- プロフィールの各タブ。tab = 'posts' | 'replies' | 'likes'（likes は本人のみ）
create or replace function public.profile_items(
  target uuid,
  tab text default 'posts',
  before_at timestamptz default null,
  lim int default 30
)
returns table (post_id uuid, activity_at timestamptz, reposter_id uuid)
language sql
stable
security invoker
set search_path = ''
as $$
  with items as (
    select p.id as post_id, p.created_at as activity_at, null::uuid as reposter_id
      from public.posts p
     where p.user_id = target
       and ((tab = 'posts' and p.reply_to_id is null) or (tab = 'replies' and p.reply_to_id is not null))
    union all
    select r.post_id, r.created_at, r.user_id
      from public.reposts r
     where tab = 'posts' and r.user_id = target
       and not exists (select 1 from public.profiles rp where rp.id = r.user_id and rp.is_banned)
    union all
    select l.post_id, l.created_at, null::uuid
      from public.likes l
     where tab = 'likes' and l.user_id = target and target = auth.uid()
  )
  select i.post_id, i.activity_at, i.reposter_id
    from items i
    join public.posts p on p.id = i.post_id          -- 見えない投稿(ブロック等)を除外
   where (before_at is null or i.activity_at < before_at)
   order by i.activity_at desc
   limit least(greatest(lim, 1), 100);
$$;
revoke all on function public.profile_items(uuid, text, timestamptz, int) from public, anon;
grant execute on function public.profile_items(uuid, text, timestamptz, int) to authenticated;

-- 投稿検索。terms は AND、from_username は完全一致、min_likes 以上。sort = 'latest' | 'popular'
create or replace function public.search_posts(
  terms text[] default '{}',
  from_username text default null,
  min_likes int default 0,
  sort text default 'latest',
  lim int default 20,
  off int default 0
)
returns table (post_id uuid)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.id
    from public.posts p
    join public.profiles a on a.id = p.user_id
   where not a.is_banned
     and (from_username is null or a.username = lower(from_username))
     and p.like_count >= greatest(coalesce(min_likes, 0), 0)
     and not exists (
           select 1 from unnest(terms) t
            where position(lower(t) in lower(p.content)) = 0)
     and not exists (select 1 from public.mutes m where m.user_id = auth.uid() and m.muted_id = p.user_id)
     and not exists (
           select 1 from public.muted_words w
            where w.user_id = auth.uid() and position(lower(w.word) in lower(p.content)) > 0)
   order by
     case when sort = 'popular' then p.like_count end desc nulls last,
     p.created_at desc, p.id desc
   limit least(greatest(lim, 1), 50)
   offset greatest(off, 0);
$$;
revoke all on function public.search_posts(text[], text, int, text, int, int) from public, anon;
grant execute on function public.search_posts(text[], text, int, text, int, int) to authenticated;

-- ユーザー検索（ユーザー名・表示名の部分一致）
create or replace function public.search_users(
  q text,
  lim int default 20,
  off int default 0
)
returns table (id uuid)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.id
    from public.profiles p
   where p.username is not null and not p.is_banned
     and not public.blocked_with(p.id)
     and char_length(btrim(coalesce(q, ''))) > 0
     and (position(lower(btrim(replace(q, '@', ''))) in p.username) > 0
          or position(lower(btrim(q)) in lower(p.display_name)) > 0)
   order by (p.username = lower(btrim(replace(q, '@', '')))) desc, p.created_at
   limit least(greatest(lim, 1), 50)
   offset greatest(off, 0);
$$;
revoke all on function public.search_users(text, int, int) from public, anon;
grant execute on function public.search_users(text, int, int) to authenticated;

-- 24時間トレンド（ハッシュタグ）。投稿者数 → 投稿数の順。
create or replace function public.trending_tags(lim int default 10)
returns table (tag text, post_count bigint, user_count bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select lower(g[1]) as tag, count(*) as post_count, count(distinct p.user_id) as user_count
    from public.posts p,
         lateral regexp_matches(
           p.content,
           '(?:^|[[:space:]])#([^[:space:]#[:punct:]、。！？「」『』（）・]{1,50})',
           'g'
         ) as m(g)
   where p.created_at > now() - interval '24 hours'
   group by 1
   order by user_count desc, post_count desc, tag
   limit least(greatest(lim, 1), 30);
$$;
revoke all on function public.trending_tags(int) from public, anon;
grant execute on function public.trending_tags(int) to authenticated;

-- 通知一覧（ミュート/ブロック/BAN相手とミュートワード該当を除外）
create or replace function public.notification_items(
  before_at timestamptz default null,
  lim int default 30
)
returns setof public.notifications
language sql
stable
security invoker
set search_path = ''
as $$
  select n.*
    from public.notifications n
    left join public.posts p on p.id = n.post_id
   where n.user_id = auth.uid()
     and (before_at is null or n.created_at < before_at)
     and not exists (select 1 from public.mutes m where m.user_id = auth.uid() and m.muted_id = n.actor_id)
     and not public.blocked_with(n.actor_id)
     and not exists (select 1 from public.profiles a where a.id = n.actor_id and a.is_banned)
     and (p.id is null or not exists (
           select 1 from public.muted_words w
            where w.user_id = auth.uid() and position(lower(w.word) in lower(p.content)) > 0))
   order by n.created_at desc
   limit least(greatest(lim, 1), 100);
$$;
revoke all on function public.notification_items(timestamptz, int) from public, anon;
grant execute on function public.notification_items(timestamptz, int) to authenticated;

create or replace function public.unread_notification_count()
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select count(*)::int
    from public.notifications n
   where n.user_id = auth.uid() and n.read_at is null
     and not exists (select 1 from public.mutes m where m.user_id = auth.uid() and m.muted_id = n.actor_id)
     and not public.blocked_with(n.actor_id)
     and not exists (select 1 from public.profiles a where a.id = n.actor_id and a.is_banned);
$$;
revoke all on function public.unread_notification_count() from public, anon;
grant execute on function public.unread_notification_count() to authenticated;

-- ---------------------------------------------------------------
-- 9. アカウント削除（本人のみ。関連データは ON DELETE CASCADE で全て消える）
-- ---------------------------------------------------------------
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from auth.users where id = auth.uid();   -- profiles → posts 等へ cascade
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------------------------------------------------------------
-- 10. Storage: 画像バケット（公開読み取り・書き込みは自分のフォルダのみ）
-- ---------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update
  set public = true,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

drop policy if exists "media_insert_own" on storage.objects;
drop policy if exists "media_select_own" on storage.objects;
drop policy if exists "media_delete_own" on storage.objects;

create policy "media_insert_own" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.is_active_user()
  );
create policy "media_select_own" on storage.objects for select to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
-- update ポリシーなし = 既存ファイルの上書き不可
