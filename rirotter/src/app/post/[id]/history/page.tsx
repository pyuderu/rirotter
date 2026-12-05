import Link from "next/link";
import { notFound } from "next/navigation";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "編集履歴" };

const fmt = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export default async function HistoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  await requireActiveUser();

  const supabase = await createClient();
  const { data: post } = await supabase
    .from("posts")
    .select("id, content, created_at, edited_at")
    .eq("id", id)
    .maybeSingle();
  if (!post) notFound();

  const { data: edits } = await supabase
    .from("post_edits")
    .select("id, content, edited_at")
    .eq("post_id", id)
    .order("edited_at", { ascending: false });
  const list = (edits ?? []) as { id: string; content: string; edited_at: string }[];

  // 各バージョンの「保存時刻」: 現在版=edited_at、過去版=その次の編集が行われた時刻の前
  // post_edits.edited_at は「編集が行われた時刻（=その版が置き換えられた時刻）」
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-extrabold">編集履歴</h1>
        <Link href={`/post/${id}`} className="btn-ghost !px-3 !py-1.5 text-xs">投稿に戻る</Link>
      </div>

      <section className="card p-4">
        <p className="text-xs font-bold text-accent-600">
          現在の内容{post.edited_at ? `（${fmt.format(new Date(post.edited_at))} に編集）` : ""}
        </p>
        <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-relaxed">
          {post.content || "（本文なし）"}
        </p>
      </section>

      {list.length === 0 && <p className="text-sm text-muted">編集履歴はありません。</p>}
      {list.map((e) => (
        <section key={e.id} className="card p-4">
          <p className="text-xs text-muted">{fmt.format(new Date(e.edited_at))} に置き換えられた内容</p>
          <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-relaxed">
            {e.content || "（本文なし）"}
          </p>
        </section>
      ))}
    </div>
  );
}
