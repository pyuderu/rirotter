import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { signInWithGoogle } from "@/app/actions";

export const metadata = { title: "ログイン" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; deleted?: string }>;
}) {
  const { user } = await getSession();
  if (user) redirect("/");
  const { error, deleted } = await searchParams;

  return (
    <div className="mx-auto mt-10 max-w-sm text-center sm:mt-20">
      <h1 className="logo-text text-5xl">Rirotter</h1>
      <p className="mt-3 text-sm text-muted">シンプルに、ひとこと。</p>

      <div className="card mt-8 p-6">
        <form action={signInWithGoogle}>
          <button className="btn-ghost w-full !py-3">
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
              <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.9 2.4 30.4 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.2z" />
              <path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-2.9-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.3 0 20 0 24s.9 7.7 2.6 10.8l7.9-6.1z" />
              <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
            </svg>
            Googleでログイン
          </button>
        </form>
        {deleted && (
          <p role="status" className="mb-4 text-sm text-second-600">
            アカウントを削除しました。ご利用ありがとうございました。
          </p>
        )}
        {error && (
          <p role="alert" className="mt-4 text-sm text-danger">
            ログインに失敗しました。もう一度お試しください。
          </p>
        )}
        <p className="mt-4 text-xs text-faint">
          ログインすると、はじめてのときはアカウントが自動で作成され、
          <Link href="/terms" className="underline">利用規約</Link>・
          <Link href="/privacy" className="underline">プライバシーポリシー</Link>
          に同意したものとみなされます。
        </p>
      </div>
    </div>
  );
}
