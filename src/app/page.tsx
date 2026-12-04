import Link from "next/link";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import PostForm from "@/components/PostForm";
import PostCard, { type PostRow } from "@/components/PostCard";

const PAGE_SIZE = 30;

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ before?: string }>;
}) {
  const { user, isAdmin } = await requireActiveUser();
  const { before } = await searchParams;

  const supabase = await createClient();
  let query = supabase
    .from("posts")
    .select("id, user_id, content, created_at, profiles(username, display_name, avatar_url)")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE_SIZE + 1);

  if (before && !Number.isNaN(Date.parse(before))) {
    query = query.lt("created_at", before);
  }

  const { data, error } = await query;
  const rows = (data ?? []) as unknown as PostRow[];
  const posts = rows.slice(0, PAGE_SIZE);
  const hasMore = rows.length > PAGE_SIZE;

  return (
    <div className="space-y-4">
      <PostForm />

      {error && (
        <p className="card p-4 text-sm text-brand-600">タイムラインを読み込めませんでした。</p>
      )}

      {!error && posts.length === 0 && (
        <p className="card p-8 text-center text-sm text-slate-500">
          まだ投稿がありません。最初の投稿をしてみましょう！
        </p>
      )}

      <div className="space-y-3">
        {posts.map((p) => (
          <PostCard key={p.id} post={p} currentUserId={user.id} isAdmin={isAdmin} />
        ))}
      </div>

      {hasMore && (
        <div className="text-center">
          <Link
            href={`/?before=${encodeURIComponent(posts[posts.length - 1].created_at)}`}
            className="btn-ghost"
          >
            もっと見る
          </Link>
        </div>
      )}
    </div>
  );
}
