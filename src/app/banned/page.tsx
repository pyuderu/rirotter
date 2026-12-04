import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";

export const metadata = { title: "アカウント停止" };

export default async function BannedPage() {
  const { user, profile } = await getSession();
  if (!user) redirect("/login");
  if (!profile?.is_banned) redirect("/");

  return (
    <div className="mx-auto mt-16 max-w-sm text-center">
      <div className="card p-6">
        <h1 className="text-xl font-extrabold text-brand-600">アカウントが停止されています</h1>
        <p className="mt-3 text-sm text-slate-500">
          このアカウントは管理者により利用が停止されました。投稿や閲覧はできません。
        </p>
      </div>
    </div>
  );
}
