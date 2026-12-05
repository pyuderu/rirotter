"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { editPost, type FormState } from "@/app/actions";
import { MAX_POST_LENGTH, charLength } from "@/lib/text";

export default function EditForm({ id, initial }: { id: string; initial: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(editPost, {});
  const [text, setText] = useState(initial);
  const count = charLength(text);
  const over = count > MAX_POST_LENGTH;

  return (
    <form action={action} className="card p-4">
      <input type="hidden" name="id" value={id} />
      <textarea
        name="content"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={5}
        className="input resize-none"
        aria-label="投稿内容"
      />
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className={`text-xs tabular-nums ${over ? "font-bold text-danger" : "text-faint"}`}>
          {count} / {MAX_POST_LENGTH}
        </span>
        <div className="flex items-center gap-2">
          <Link href={`/post/${id}`} className="btn-ghost">
            キャンセル
          </Link>
          <button className="btn-primary" disabled={pending || over}>
            {pending ? "保存中…" : "保存"}
          </button>
        </div>
      </div>
      {state.error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {state.error}
        </p>
      )}
    </form>
  );
}
