"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BellIcon, BookmarkIcon, HomeIcon, SearchIcon, UserIcon } from "./icons";

type Props = { username: string; unread: number };

function items(username: string) {
  return [
    { href: "/", label: "ホーム", Icon: HomeIcon, match: (p: string) => p === "/" },
    { href: "/search", label: "検索", Icon: SearchIcon, match: (p: string) => p.startsWith("/search") },
    { href: "/notifications", label: "通知", Icon: BellIcon, match: (p: string) => p.startsWith("/notifications") },
    { href: "/bookmarks", label: "ブックマーク", Icon: BookmarkIcon, match: (p: string) => p.startsWith("/bookmarks") },
    { href: `/u/${username}`, label: "プロフィール", Icon: UserIcon, match: (p: string) => p.startsWith(`/u/${username}`) },
  ];
}

function Badge({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="absolute -right-2 -top-1.5 min-w-[18px] rounded-full bg-accent-500 px-1 text-center text-[10px] font-bold leading-[18px] text-white">
      {n > 99 ? "99+" : n}
    </span>
  );
}

/** PC: ヘッダー内のテキストナビ */
export function TopNav({ username, unread }: Props) {
  const pathname = usePathname();
  return (
    <nav className="hidden items-center gap-1 md:flex" aria-label="メイン">
      {items(username).map(({ href, label, Icon, match }) => {
        const active = match(pathname);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`relative inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold transition ${
              active ? "bg-accent-50 text-accent-600" : "text-muted hover:bg-hover"
            }`}
          >
            <span className="relative">
              <Icon />
              {href === "/notifications" && <Badge n={unread} />}
            </span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/** スマホ: 画面下の固定タブバー */
export function BottomNav({ username, unread }: Props) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="メイン"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="mx-auto flex max-w-2xl">
        {items(username).map(({ href, label, Icon, match }) => {
          const active = match(pathname);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                className={`flex h-14 items-center justify-center ${active ? "text-accent-600" : "text-muted"}`}
              >
                <span className="relative">
                  <Icon size={24} filled={active && href === "/bookmarks"} />
                  {href === "/notifications" && <Badge n={unread} />}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
