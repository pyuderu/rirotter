import Link from "next/link";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { hydratePosts, type FeedItem } from "@/lib/posts";
import PostForm from "@/components/PostForm";
import PostCard from "@/components/PostCard";
import Tabs from "@/components/Tabs";

const PAGE_SIZE = 30;

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ before?: string; tab?: string }>;
}) {
  const { user, isAdmin } = await requireActiveUser();
  const { before, tab } = await searchParams;
  const scope = tab === "following" ? "following" : "all";

  const supabase = await createClient();
  // timeline_items は SECURITY INVOKER の SQL 関数。RLS・ブロック・ミュート・ミュートワードが適用される。
  const { data, error } = await supabase.rpc("timeline_items", {
    scope,
    before_at: before && !Number.isNaN(Date.parse(before)) ? before : null,
    lim: PAGE_SIZE + 1,
  });

  const rows = (data ?? []) as FeedItem[];
  const page = rows.slice(0, PAGE_SIZE);
  const hasMore = rows.length > PAGE_SIZE;
  const posts = await hydratePosts(supabase, page, user.id);

  return (
    <div className="space-y-4">
      <PostForm userId={user.id} />

      <Tabs
        current={scope}
        tabs={[
          { key: "all", label: "全体", href: "/" },
          { key: "following", label: "フォロー中", href: "/?tab=following" },
        ]}
      />

      {error && <p className="card p-4 text-sm text-danger">タイムラインを読み込めませんでした。</p>}

      {!error && posts.length === 0 && (
        <p className="card p-8 text-center text-sm text-muted">
          {scope === "following"
            ? "フォロー中のユーザーの投稿がまだありません。気になる人をフォローしてみましょう。"
            : "まだ投稿がありません。最初の投稿をしてみましょう！"}
        </p>
      )}

      <div className="space-y-3">
        {posts.map((p) => (
          <PostCard key={`${p.id}-${p.repostedBy?.username ?? ""}`} post={p} currentUserId={user.id} isAdmin={isAdmin} />
        ))}
      </div>

      {hasMore && (
        <div className="text-center">
          <Link
            href={`/?${scope === "following" ? "tab=following&" : ""}before=${encodeURIComponent(page[page.length - 1].activity_at)}`}
            className="btn-ghost"
          >
            もっと見る
          </Link>
        </div>
      )}
    </div>
  );
}
