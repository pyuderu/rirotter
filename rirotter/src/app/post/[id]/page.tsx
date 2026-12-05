import Link from "next/link";
import { notFound } from "next/navigation";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getMuteFilter, hydratePosts, itemsFromIds, POST_SELECT, type RawPost } from "@/lib/posts";
import PostCard from "@/components/PostCard";
import PostForm from "@/components/PostForm";

export const metadata = { title: "投稿" };

const REPLY_PAGE = 30;

export default async function PostPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ after?: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { after } = await searchParams;
  const { user, isAdmin } = await requireActiveUser();
  const supabase = await createClient();

  const { data: row } = await supabase.from("posts").select(POST_SELECT).eq("id", id).maybeSingle();
  if (!row) notFound();
  const raw = row as unknown as RawPost;

  const [[post], parent] = await Promise.all([
    hydratePosts(supabase, itemsFromIds([raw]), user.id),
    raw.reply_to_id ? hydratePosts(supabase, itemsFromIds([{ id: raw.reply_to_id, created_at: "" }]), user.id) : Promise.resolve([]),
  ]);

  let q = supabase
    .from("posts")
    .select("id, created_at, user_id, content")
    .eq("reply_to_id", id)
    .order("created_at", { ascending: true })
    .limit(REPLY_PAGE + 1);
  if (after && !Number.isNaN(Date.parse(after))) q = q.gt("created_at", after);
  const { data: replyRows } = await q;
  const all = (replyRows ?? []) as { id: string; created_at: string; user_id: string; content: string }[];
  const hasMore = all.length > REPLY_PAGE;
  const pageRows = all.slice(0, REPLY_PAGE);
  const visible = await getMuteFilter(supabase, user.id);
  const replies = await hydratePosts(supabase, itemsFromIds(pageRows.filter(visible)), user.id);

  return (
    <div className="space-y-3">
      {raw.reply_to_id && (
        parent[0] ? (
          <PostCard post={parent[0]} currentUserId={user.id} isAdmin={isAdmin} />
        ) : (
          <p className="card p-4 text-sm text-muted">返信先の投稿は削除されたか、表示できません。</p>
        )
      )}

      <PostCard post={post} currentUserId={user.id} isAdmin={isAdmin} />

      <div id="reply" className="scroll-mt-20">
        <PostForm
          userId={user.id}
          replyTo={id}
          placeholder="返信をポスト"
          submitLabel="返信する"
          rows={2}
        />
      </div>

      {replies.length > 0 && (
        <h2 className="pt-2 text-sm font-bold text-muted">返信</h2>
      )}
      <div className="space-y-3">
        {replies.map((r) => (
          <PostCard key={r.id} post={r} currentUserId={user.id} isAdmin={isAdmin} />
        ))}
      </div>

      {hasMore && (
        <div className="text-center">
          <Link
            href={`/post/${id}?after=${encodeURIComponent(pageRows[pageRows.length - 1].created_at)}`}
            className="btn-ghost"
          >
            続きの返信を見る
          </Link>
        </div>
      )}
    </div>
  );
}
