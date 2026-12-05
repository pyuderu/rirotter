"use client";

import { useActionState } from "react";
import { deleteAccount } from "@/app/settings/actions";
import type { FormState } from "@/app/actions";

export default function DeleteAccountForm({ username }: { username: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(deleteAccount, {});
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm("本当にアカウントを削除しますか？\n投稿・画像・フォロー情報はすべて削除され、元に戻せません。")) e.preventDefault();
      }}
      className="space-y-3"
    >
      <label htmlFor="confirm" className="block text-sm">
        確認のため、あなたのユーザー名 <b>@{username}</b> を入力してください。
      </label>
      <input id="confirm" name="confirm" autoComplete="off" autoCapitalize="none" spellCheck={false} required className="input" placeholder={username} />
      {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <button className="btn-danger" disabled={pending}>{pending ? "削除中…" : "アカウントを完全に削除する"}</button>
    </form>
  );
}
