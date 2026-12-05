import Link from "next/link";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { hydratePosts, itemsFromIds } from "@/lib/posts";
import { parseSearchQuery } from "@/lib/text";
import PostCard from "@/components/PostCard";
import Tabs from "@/components/Tabs";
import UserRow, { type UserLite } from "@/components/UserRow";
import { SearchIcon } from "@/components/icons";

export const metadata = { title: "検索" };

const PAGE_SIZE = 20;
const MIN_OPTIONS = [0, 1, 5, 10, 50, 100];

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string; sort?: string; min?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const { user, isAdmin } = await requireActiveUser();
  const supabase = await createClient();

  const q = (sp.q ?? "").slice(0, 200).trim();
  const type = sp.type === "users" ? "users" : "posts";
  const sort = sp.sort === "popular" ? "popular" : "latest";
  const minSelect = MIN_OPTIONS.includes(Number(sp.min)) ? Number(sp.min) : 0;
  const page = Math.max(1, Math.min(100, Number.parseInt(sp.page ?? "1", 10) || 1));

  const parsed = parseSearchQuery(q);
  const minLikes = Math.max(parsed.minLikes, minSelect);
  const hasQuery = type === "users" ? q.length > 0 : parsed.terms.length > 0 || !!parsed.from || minLikes > 0;

  const href = (over: Record<string, string | number | undefined>) => {
    const u = new URLSearchParams();
    const base: Record<string, string | number | undefined> = { q, type, sort, min: minSelect || undefined, page: undefined, ...over };
    for (const [k, v] of Object.entries(base)) if (v !== undefined && v !== "") u.set(k, String(v));
    return `/search?${u.toString()}`;
  };

  const form = (
    <form action="/search" className="card space-y-3 p-4">
      <input type="hidden" name="type" value={type} />
      <div className="flex gap-2">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
          <input
            name="q"
            defaultValue={q}
            maxLength={200}
            placeholder="キーワード / from:@ユーザー名 / #タグ"
            className="input !pl-10"
            aria-label="検索"
            autoComplete="off"
          />
        </div>
        <button className="btn-primary">検索</button>
      </div>
      {type === "posts" && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <label className="flex items-center gap-2">
            <span className="text-muted">いいね</span>
            <select name="min" defaultValue={String(minSelect)} className="input !w-auto !py-1.5 !text-sm">
              {MIN_OPTIONS.map((n) => (
                <option key={n} value={n}>{n === 0 ? "指定なし" : `${n}以上`}</option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2">
            <span className="text-muted">並び順</span>
            <select name="sort" defaultValue={sort} className="input !w-auto !py-1.5 !text-sm">
              <option value="latest">新しい順</option>
              <option value="popular">いいねが多い順</option>
            </select>
          </label>
        </div>
      )}
      <p className="text-xs text-faint">
        例: <code>from:@username</code>（特定ユーザーの投稿）、<code>猫 min_faves:10</code>（いいね10以上）
      </p>
    </form>
  );

  const tabs = (
    <Tabs
      current={type}
      tabs={[
        { key: "posts", label: "投稿", href: q ? `/search?q=${encodeURIComponent(q)}&type=posts` : "/search" },
        { key: "users", label: "ユーザー", href: `/search?q=${encodeURIComponent(q)}&type=users` },
      ]}
    />
  );

  // ---- 検索語なし: 24時間トレンド ----
  if (!hasQuery) {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const [tagsRes, hotRes] = await Promise.all([
      supabase.rpc("trending_tags", { lim: 10 }),
      supabase
        .from("posts")
        .select("id, created_at")
        .is("reply_to_id", null)
        .gte("created_at", since)
        .gt("like_count", 0)
        .order("like_count", { ascending: false })
        .order("repost_count", { ascending: false })
        .limit(5),
    ]);
    const tags = (tagsRes.data ?? []) as { tag: string; post_count: number; user_count: number }[];
    const hot = await hydratePosts(
      supabase,
      itemsFromIds((hotRes.data ?? []) as { id: string; created_at: string }[]),
      user.id,
    );

    return (
      <div className="space-y-4">
        {form}
        {tabs}
        <section className="card overflow-hidden">
          <h2 className="border-b border-line px-4 py-3 text-base font-extrabold">24時間のトレンド</h2>
          {tags.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted">
              まだトレンドはありません。投稿に <b>#タグ</b> を付けると、ここに表示されます。
            </p>
          ) : (
            <ol className="divide-y divide-line">
              {tags.map((t, i) => (
                <li key={t.tag}>
                  <Link href={`/search?q=${encodeURIComponent("#" + t.tag)}`} className="flex items-center gap-3 px-4 py-3 hover:bg-hover">
                    <span className="w-5 text-sm font-bold tabular-nums text-faint">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">#{t.tag}</span>
                      <span className="text-xs text-muted">{t.post_count}件の投稿・{t.user_count}人</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </section>

        {hot.length > 0 && (
          <section className="space-y-3">
            <h2 className="px-1 text-base font-extrabold">話題の投稿（24時間）</h2>
            {hot.map((p) => (
              <PostCard key={p.id} post={p} currentUserId={user.id} isAdmin={isAdmin} />
            ))}
          </section>
        )}
      </div>
    );
  }

  // ---- ユーザー検索 ----
  if (type === "users") {
    const { data } = await supabase.rpc("search_users", { q, lim: PAGE_SIZE + 1, off: (page - 1) * PAGE_SIZE });
    const ids = ((data ?? []) as { id: string }[]).map((r) => r.id);
    const pageIds = ids.slice(0, PAGE_SIZE);
    const { data: profs } = pageIds.length
      ? await supabase.from("profiles").select("id, username, display_name, avatar_url, bio").in("id", pageIds)
      : { data: [] };
    const map = new Map(((profs ?? []) as UserLite[]).map((u) => [u.id, u]));
    const users = pageIds.map((id) => map.get(id)).filter((u): u is UserLite => !!u);

    return (
      <div className="space-y-4">
        {form}
        {tabs}
        {users.length === 0 ? (
          <p className="card p-8 text-center text-sm text-muted">「{q}」に一致するユーザーはいません。</p>
        ) : (
          <ul className="card divide-y divide-line">
            {users.map((u) => <UserRow key={u.id} user={u} />)}
          </ul>
        )}
        {ids.length > PAGE_SIZE && (
          <div className="text-center"><Link href={href({ page: page + 1 })} className="btn-ghost">もっと見る</Link></div>
        )}
      </div>
    );
  }

  // ---- 投稿検索 ----
  const { data, error } = await supabase.rpc("search_posts", {
    terms: parsed.terms,
    from_username: parsed.from,
    min_likes: minLikes,
    sort,
    lim: PAGE_SIZE + 1,
    off: (page - 1) * PAGE_SIZE,
  });
  const ids = ((data ?? []) as { post_id: string }[]).map((r) => r.post_id);
  const pageIds = ids.slice(0, PAGE_SIZE);
  const posts = await hydratePosts(
    supabase,
    pageIds.map((id) => ({ post_id: id, activity_at: "", reposter_id: null })),
    user.id,
  );

  return (
    <div className="space-y-4">
      {form}
      {tabs}
      {error && <p className="card p-4 text-sm text-danger">検索できませんでした。</p>}
      {!error && posts.length === 0 && (
        <p className="card p-8 text-center text-sm text-muted">条件に一致する投稿はありません。</p>
      )}
      <div className="space-y-3">
        {posts.map((p) => <PostCard key={p.id} post={p} currentUserId={user.id} isAdmin={isAdmin} />)}
      </div>
      {ids.length > PAGE_SIZE && (
        <div className="text-center"><Link href={href({ page: page + 1 })} className="btn-ghost">もっと見る</Link></div>
      )}
    </div>
  );
}
