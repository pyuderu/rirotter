"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { setBookmark, setLike, setRepost } from "@/app/interactions";
import { BookmarkIcon, HeartIcon, PencilIcon, RepeatIcon, ReplyIcon } from "./icons";
import { useClickAway } from "./useClickAway";

type Props = {
  postId: string;
  replyCount: number;
  repostCount: number;
  quoteCount: number;
  likeCount: number;
  liked: boolean;
  reposted: boolean;
  bookmarked: boolean;
};

const fmt = (n: number) => (n > 0 ? String(n) : "");

export default function PostActions(p: Props) {
  const [s, setS] = useState({
    liked: p.liked,
    likes: p.likeCount,
    reposted: p.reposted,
    reposts: p.repostCount,
    bookmarked: p.bookmarked,
  });
  const [error, setError] = useState("");
  const [, start] = useTransition();
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useClickAway(menuRef, menu, () => setMenu(false));

  // 楽観的更新。サーバーが失敗を返したら元に戻す。
  function toggle(kind: "like" | "repost" | "bookmark") {
    const prev = s;
    const next = { ...s };
    if (kind === "like") {
      next.liked = !s.liked;
      next.likes = Math.max(0, s.likes + (next.liked ? 1 : -1));
    } else if (kind === "repost") {
      next.reposted = !s.reposted;
      next.reposts = Math.max(0, s.reposts + (next.reposted ? 1 : -1));
    } else {
      next.bookmarked = !s.bookmarked;
    }
    setS(next);
    setError("");
    start(async () => {
      const r =
        kind === "like"
          ? await setLike(p.postId, next.liked)
          : kind === "repost"
            ? await setRepost(p.postId, next.reposted)
            : await setBookmark(p.postId, next.bookmarked);
      if (!r.ok) {
        setS(prev);
        setError(r.error ?? "操作できませんでした。");
      }
    });
  }

  const base =
    "group inline-flex min-h-9 items-center gap-1.5 rounded-full px-2 text-xs text-muted transition hover:bg-hover";

  return (
    <div className="mt-2 -ml-2">
      <div className="flex items-center justify-between gap-1 sm:max-w-md">
        <Link href={`/post/${p.postId}#reply`} className={`${base} hover:text-second-600`} aria-label="返信">
          <ReplyIcon />
          <span className="tabular-nums">{fmt(p.replyCount)}</span>
        </Link>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenu((v) => !v)}
            className={`${base} ${s.reposted ? "!text-second-600" : "hover:text-second-600"}`}
            aria-label="リポスト・引用"
            aria-haspopup="menu"
            aria-expanded={menu}
          >
            <RepeatIcon />
            <span className="tabular-nums">{fmt(s.reposts)}</span>
          </button>
          {menu && (
            <div
              role="menu"
              className="absolute bottom-full left-0 z-20 mb-1 w-44 overflow-hidden rounded-xl border border-line bg-surface py-1 text-sm shadow-lg"
            >
              <button
                role="menuitem"
                type="button"
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left hover:bg-hover"
                onClick={() => {
                  setMenu(false);
                  toggle("repost");
                }}
              >
                <RepeatIcon />
                {s.reposted ? "リポストを取り消す" : "リポスト"}
              </button>
              <Link
                role="menuitem"
                href={`/compose?quote=${p.postId}`}
                className="flex items-center gap-2 px-3 py-2.5 hover:bg-hover"
              >
                <PencilIcon />
                引用{p.quoteCount > 0 ? ` (${p.quoteCount})` : ""}
              </Link>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => toggle("like")}
          className={`${base} ${s.liked ? "!text-brand-500" : "hover:text-brand-500"}`}
          aria-pressed={s.liked}
          aria-label="いいね"
        >
          <HeartIcon filled={s.liked} />
          <span className="tabular-nums">{fmt(s.likes)}</span>
        </button>

        <button
          type="button"
          onClick={() => toggle("bookmark")}
          className={`${base} ${s.bookmarked ? "!text-accent-600" : "hover:text-accent-600"}`}
          aria-pressed={s.bookmarked}
          aria-label="ブックマーク"
        >
          <BookmarkIcon filled={s.bookmarked} />
        </button>
      </div>
      {error && (
        <p role="alert" className="ml-2 mt-1 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
