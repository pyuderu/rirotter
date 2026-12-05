import { requireActiveUser } from "@/lib/auth";
import DeleteAccountForm from "@/components/DeleteAccountForm";

export const metadata = { title: "アカウントの削除" };

export default async function AccountPage() {
  const { profile } = await requireActiveUser();
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">アカウントの削除</h1>
      <section className="card space-y-4 p-4">
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
          <li>あなたの投稿・返信・画像・いいね・リポスト・ブックマーク・フォロー関係・通知がすべて削除されます。</li>
          <li>削除したデータは復元できません。</li>
          <li>同じユーザー名を、他の人が後から取得できる可能性があります。</li>
          <li>同じ Google アカウントで再ログインすると、新しいアカウントとして作成されます。</li>
        </ul>
        <DeleteAccountForm username={profile.username!} />
      </section>
    </div>
  );
}
