import Link from "next/link";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/actions";
import Avatar from "./Avatar";
import { BottomNav, TopNav } from "./Nav";
import { SlidersIcon } from "./icons";

export default async function Header() {
  const { user, profile, isAdmin } = await getSession();
  const active = !!(user && profile?.username && !profile.is_banned);

  let unread = 0;
  if (active) {
    const supabase = await createClient();
    const { data } = await supabase.rpc("unread_notification_count");
    unread = typeof data === "number" ? data : 0;
  }

  return (
    <>
      <header className="sticky top-0 z-10 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-3 px-4">
          <Link href="/" className="logo-text text-2xl">
            Rirotter
          </Link>

          {active && profile?.username && <TopNav username={profile.username} unread={unread} />}

          {active && profile?.username ? (
            <div className="flex items-center gap-1.5 sm:gap-2">
              {isAdmin && (
                <Link
                  href="/admin"
                  className="rounded-full bg-second-50 px-3 py-1 text-xs font-bold text-second-600 hover:bg-second-100"
                >
                  管理
                </Link>
              )}
              <Link href={`/u/${profile.username}`} className="hidden items-center sm:flex" aria-label="プロフィール">
                <Avatar url={profile.avatar_url} name={profile.display_name || profile.username} size={28} />
              </Link>
              <Link href="/settings" className="rounded-full p-2 text-muted hover:bg-hover" aria-label="設定">
                <SlidersIcon />
              </Link>
              <form action={signOut}>
                <button className="btn-ghost !px-3 !py-1.5 text-xs">ログアウト</button>
              </form>
            </div>
          ) : user ? (
            <form action={signOut}>
              <button className="btn-ghost !px-3 !py-1.5 text-xs">ログアウト</button>
            </form>
          ) : null}
        </div>
      </header>
      {active && profile?.username && <BottomNav username={profile.username} unread={unread} />}
    </>
  );
}
