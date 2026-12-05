"use client";

import { useTransition } from "react";
import { setBlock, setMute } from "@/app/interactions";

/** プロフィール上のミュート / ブロック切替ボタン */
export default function RelationButtons({
  targetId,
  username,
  muted,
  blocked,
}: {
  targetId: string;
  username: string;
  muted: boolean;
  blocked: boolean;
}) {
  const [pending, start] = useTransition();
  const small = "btn-ghost !px-3 !py-1.5 text-xs";
  return (
    <div className="flex flex-wrap justify-end gap-2">
      {!blocked && (
        <button
          className={small}
          disabled={pending}
          onClick={() => start(async () => void (await setMute(targetId, !muted)))}
        >
          {muted ? "ミュート解除" : "ミュート"}
        </button>
      )}
      <button
        className={blocked ? small : "btn-danger !px-3 !py-1.5 text-xs"}
        disabled={pending}
        onClick={() => {
          if (!blocked && !confirm(`@${username} をブロックしますか？\nお互いの投稿が見えなくなり、フォローも解除されます。`)) return;
          start(async () => void (await setBlock(targetId, !blocked)));
        }}
      >
        {blocked ? "ブロック解除" : "ブロック"}
      </button>
    </div>
  );
}
