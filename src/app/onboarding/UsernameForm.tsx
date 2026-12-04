"use client";

import { useActionState } from "react";
import { setUsername, type FormState } from "@/app/actions";

export default function UsernameForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(setUsername, {});

  return (
    <form action={action} className="mt-5 space-y-3">
      <label className="block text-sm font-bold" htmlFor="username">
        ユーザー名
      </label>
      <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3 focus-within:border-aqua-400 focus-within:bg-white">
        <span className="font-bold text-aqua-600">@</span>
        <input
          id="username"
          name="username"
          required
          minLength={3}
          maxLength={15}
          pattern="[A-Za-z0-9_]{3,15}"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="rirotter_taro"
          className="w-full bg-transparent px-2 py-3 text-base focus:outline-none"
        />
      </div>
      <p className="text-xs text-slate-400">
        半角英数字とアンダースコア(_)、3〜15文字。大文字は小文字に変換されます。
      </p>
      {state.error && (
        <p role="alert" className="text-sm text-brand-600">
          {state.error}
        </p>
      )}
      <button className="btn-primary w-full !py-3" disabled={pending}>
        {pending ? "設定中…" : "はじめる"}
      </button>
    </form>
  );
}
