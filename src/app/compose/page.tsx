import Link from "next/link";
import { notFound } from "next/navigation";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { hydratePosts, itemsFromIds, POST_SELECT, type RawPost } from "@/lib/posts";
import PostCard from "@/components/PostCard";
import PostForm from "@/components/PostForm";

export const metadata = { title: "引用して投稿" };

export default async function ComposePage({
  searchParams,
}: {
  searchParams: Promise<{ quote?: string }>;
}) {
  const { quote } = await searchParams;
  if (!quote || !/^[0-9a-f-]{36}$/i.test(quote)) notFound();
  const { user, isAdmin } = await requireActiveUser();

  const supabase = await createClient();
  const { data } = await supabase.from("posts").select(POST_SELECT).eq("id", quote).maybeSingle();
  if (!data) notFound();
  const [target] = await hydratePosts(supabase, itemsFromIds([data as unknown as RawPost]), user.id);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-extrabold">引用して投稿</h1>
        <Link href={`/post/${quote}`} className="btn-ghost !px-3 !py-1.5 text-xs">キャンセル</Link>
      </div>
      <PostForm
        userId={user.id}
        quoteOf={quote}
        placeholder="コメントを追加"
        submitLabel="引用する"
        goToPostOnSuccess
      />
      <PostCard post={target} currentUserId={user.id} isAdmin={isAdmin} hideActions />
    </div>
  );
}
