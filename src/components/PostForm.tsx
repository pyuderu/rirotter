"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createPost, type FormState } from "@/app/actions";

const MAX = 280;

export default function PostForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(createPost, {});
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (state.ok) {
      setText("");
      ref.current?.focus();
    }
  }, [state]);

  const count = [...text].length;
  const over = count > MAX;

  return (
    <form action={action} className="card p-4">
      <textarea
        ref={ref}
        name="content"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        placeholder="いまどうしてる？"
        className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 p-3 text-base placeholder:text-slate-400 focus:border-aqua-400 focus:bg-white focus:outline-none"
        aria-label="投稿内容"
      />
      <div className="mt-3 flex items-center justify-between gap-3">
        <span
          className={`text-xs tabular-nums ${over ? "font-bold text-brand-600" : "text-slate-400"}`}
        >
          {count} / {MAX}
        </span>
        <button className="btn-primary" disabled={pending || over || count === 0}>
          {pending ? "投稿中…" : "投稿する"}
        </button>
      </div>
      {state.error && (
        <p role="alert" className="mt-2 text-sm text-brand-600">
          {state.error}
        </p>
      )}
    </form>
  );
}
