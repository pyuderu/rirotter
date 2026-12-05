import Link from "next/link";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { hydratePosts } from "@/lib/posts";
import PostCard from "@/components/PostCard";

export const metadata = { title: "ブックマーク" };

const PAGE_SIZE = 30;

export default async function BookmarksPage({
  searchParams,
}: {
  searchParams: Promise<{ before?: string }>;
}) {
  const { user, isAdmin } = await requireActiveUser();
  const { before } = await searchParams;
  const supabase = await createClient();

  // RLS により自分のブックマークしか読めない（user_id の絞り込みは念のため）
  let q = supabase
    .from("bookmarks")
    .select("post_id, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (before && !Number.isNaN(Date.parse(before))) q = q.lt("created_at", before);

  const { data } = await q;
  const rows = (data ?? []) as { post_id: string; created_at: string }[];
  const page = rows.slice(0, PAGE_SIZE);
  const posts = await hydratePosts(
    supabase,
    page.map((r) => ({ post_id: r.post_id, activity_at: r.created_at, reposter_id: null })),
    user.id,
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold">ブックマーク</h1>
        <p className="mt-1 text-sm text-muted">ブックマークは自分だけが見られます。</p>
      </div>

      {posts.length === 0 && (
        <p className="card p-8 text-center text-sm text-muted">ブックマークした投稿はまだありません。</p>
      )}
      <div className="space-y-3">
        {posts.map((p) => (
          <PostCard key={p.id} post={p} currentUserId={user.id} isAdmin={isAdmin} />
        ))}
      </div>

      {rows.length > PAGE_SIZE && (
        <div className="text-center">
          <Link href={`/bookmarks?before=${encodeURIComponent(page[page.length - 1].created_at)}`} className="btn-ghost">
            もっと見る
          </Link>
        </div>
      )}
    </div>
  );
}
