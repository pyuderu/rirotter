"use client";

import { useState, useTransition } from "react";
import { setFollow } from "@/app/interactions";

export default function FollowButton({
  targetId,
  initialFollowing,
}: {
  targetId: string;
  initialFollowing: boolean;
}) {
  const [following, setFollowing] = useState(initialFollowing);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  function click() {
    const next = !following;
    setFollowing(next);
    setError("");
    start(async () => {
      const r = await setFollow(targetId, next);
      if (!r.ok) {
        setFollowing(!next);
        setError(r.error ?? "操作できませんでした。");
      }
    });
  }

  return (
    <div className="text-right">
      <button
        onClick={click}
        disabled={pending}
        aria-pressed={following}
        className={following ? "btn-ghost" : "btn-primary"}
      >
        {following ? "フォロー中" : "フォローする"}
      </button>
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}
