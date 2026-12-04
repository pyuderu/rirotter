import Link from "next/link";
import { getSession } from "@/lib/auth";
import { signOut } from "@/app/actions";
import Avatar from "./Avatar";

export default async function Header() {
  const { user, profile, isAdmin } = await getSession();

  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
        <Link href="/" className="logo-text text-2xl">
          Rirotter
        </Link>

        {user && profile?.username && !profile.is_banned ? (
          <nav className="flex items-center gap-2 sm:gap-3">
            {isAdmin && (
              <Link
                href="/admin"
                className="rounded-full bg-aqua-50 px-3 py-1 text-xs font-bold text-aqua-600 hover:bg-aqua-100"
              >
                管理
              </Link>
            )}
            <span className="flex items-center gap-2">
              <Avatar url={profile.avatar_url} name={profile.display_name || profile.username} size={28} />
              <span className="hidden text-sm font-medium text-slate-600 sm:inline">
                @{profile.username}
              </span>
            </span>
            <form action={signOut}>
              <button className="btn-ghost !px-3 !py-1.5 text-xs">ログアウト</button>
            </form>
          </nav>
        ) : user ? (
          <form action={signOut}>
            <button className="btn-ghost !px-3 !py-1.5 text-xs">ログアウト</button>
          </form>
        ) : null}
      </div>
    </header>
  );
}
