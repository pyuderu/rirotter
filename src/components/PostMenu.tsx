"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { deletePost } from "@/app/actions";
import { setBlock, setMute } from "@/app/interactions";
import { MoreIcon } from "./icons";
import { useClickAway } from "./useClickAway";

type Props = {
  postId: string;
  authorId: string;
  authorUsername: string;
  mine: boolean;
  isAdmin: boolean;
};

/** 「⋯」メニュー。表示制御のみで、実際の権限は RLS / DB 関数がサーバー側で強制する。 */
export default function PostMenu({ postId, authorId, authorUsername, mine, isAdmin }: Props) {
  const [open, setOpen] = useState(false);
  const [, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);
  useClickAway(ref, open, () => setOpen(false));

  const item = "flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-hover";

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="rounded-full p-1.5 text-muted hover:bg-hover"
        aria-label="その他"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <MoreIcon />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-20 mt-1 w-56 overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-lg"
        >
          {mine && (
            <Link role="menuitem" href={`/post/${postId}/edit`} className={item}>
              編集
            </Link>
          )}
          {!mine && (
            <>
              <button
                role="menuitem"
                type="button"
                className={item}
                onClick={() => {
                  setOpen(false);
                  start(async () => {
                    await setMute(authorId, true);
                  });
                }}
              >
                @{authorUsername} をミュート
              </button>
              <button
                role="menuitem"
                type="button"
                className={`${item} text-danger`}
                onClick={() => {
                  if (!confirm(`@${authorUsername} をブロックしますか？\nお互いの投稿が見えなくなり、フォローも解除されます。`)) return;
                  setOpen(false);
                  start(async () => {
                    await setBlock(authorId, true);
                  });
                }}
              >
                @{authorUsername} をブロック
              </button>
            </>
          )}
          {(mine || isAdmin) && (
            <form
              action={deletePost}
              onSubmit={(e) => {
                if (!confirm("この投稿を削除しますか？（元に戻せません）")) e.preventDefault();
              }}
            >
              <input type="hidden" name="id" value={postId} />
              <button role="menuitem" className={`${item} text-danger`}>
                {mine ? "削除" : "削除（管理者）"}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
