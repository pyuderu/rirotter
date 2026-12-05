import { notFound, redirect } from "next/navigation";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import EditForm from "@/components/EditForm";

export const metadata = { title: "投稿を編集" };

export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { user } = await requireActiveUser();

  const supabase = await createClient();
  const { data } = await supabase.from("posts").select("id, user_id, content").eq("id", id).maybeSingle();
  if (!data) notFound();
  // 画面上の制御のみ。実際の権限は edit_post()（DB関数）が本人確認する。
  if (data.user_id !== user.id) redirect(`/post/${id}`);

  return (
    <div className="space-y-3">
      <h1 className="text-xl font-extrabold">投稿を編集</h1>
      <p className="text-sm text-muted">
        編集すると「編集済み」と表示され、変更前の内容は編集履歴として公開されます。画像の変更はできません。
      </p>
      <EditForm id={id} initial={data.content} />
    </div>
  );
}
