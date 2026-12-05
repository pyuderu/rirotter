import Link from "next/link";
import { cookies } from "next/headers";
import { requireActiveUser } from "@/lib/auth";
import ThemeSwitcher from "@/components/ThemeSwitcher";
import { ACCENT_COOKIE, MODE_COOKIE, parseAccent, parseMode } from "@/lib/theme";

export const metadata = { title: "設定" };

export default async function SettingsPage() {
  const { profile, isAdmin } = await requireActiveUser();
  const store = await cookies();
  const mode = parseMode(store.get(MODE_COOKIE)?.value);
  const accent = parseAccent(store.get(ACCENT_COOKIE)?.value);

  const row = "flex items-center justify-between px-4 py-3.5 text-sm font-bold hover:bg-hover";

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-extrabold">設定</h1>

      <section className="card space-y-4 p-4">
        <h2 className="text-base font-extrabold">表示</h2>
        <ThemeSwitcher initialMode={mode} initialAccent={accent} />
        <p className="text-xs text-faint">この設定はこの端末のブラウザに保存されます。</p>
      </section>

      <section className="card divide-y divide-line overflow-hidden">
        <Link href="/settings/profile" className={row}>プロフィールを編集<span className="text-faint">›</span></Link>
        <Link href={`/u/${profile.username}`} className={row}>自分のプロフィールを見る<span className="text-faint">›</span></Link>
        <Link href="/settings/safety" className={row}>ミュート・ブロック<span className="text-faint">›</span></Link>
        <Link href="/bookmarks" className={row}>ブックマーク<span className="text-faint">›</span></Link>
        <Link href="/settings/account" className={row}>アカウントの削除<span className="text-faint">›</span></Link>
        {isAdmin && <Link href="/admin" className={row}>管理パネル<span className="text-faint">›</span></Link>}
      </section>

      <section className="card divide-y divide-line overflow-hidden">
        <Link href="/terms" className={row}>利用規約<span className="text-faint">›</span></Link>
        <Link href="/privacy" className={row}>プライバシーポリシー<span className="text-faint">›</span></Link>
        <Link href="/contact" className={row}>お問い合わせ<span className="text-faint">›</span></Link>
      </section>
    </div>
  );
}
