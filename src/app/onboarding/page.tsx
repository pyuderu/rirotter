import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import UsernameForm from "./UsernameForm";

export const metadata = { title: "ユーザー名の設定" };

export default async function OnboardingPage() {
  const { user, profile } = await getSession();
  if (!user || !profile) redirect("/login");
  if (profile.is_banned) redirect("/banned");
  if (profile.username) redirect("/");

  return (
    <div className="mx-auto mt-8 max-w-sm">
      <div className="card p-6">
        <h1 className="text-xl font-extrabold">ようこそ、Rirotterへ</h1>
        <p className="mt-2 text-sm text-slate-500">
          あなたのユーザー名を決めましょう。ほかの人と重複はできません。
        </p>
        <UsernameForm />
      </div>
    </div>
  );
}
