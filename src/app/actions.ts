"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSession, requireActiveUser } from "@/lib/auth";

export type FormState = { error?: string; ok?: boolean };

const MAX_POST_LENGTH = 280;

async function siteOrigin() {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  const h = await headers();
  return h.get("origin") ?? "http://localhost:3000";
}

export async function signInWithGoogle() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${await siteOrigin()}/auth/callback` },
  });
  if (error || !data.url) redirect("/login?error=1");
  redirect(data.url);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

const USERNAME_ERRORS: Record<string, string> = {
  invalid_username: "ユーザー名は半角英数字とアンダースコア(_)の3〜15文字で入力してください。",
  reserved_username: "このユーザー名は使用できません。",
  username_taken: "このユーザー名はすでに使われています。",
  username_already_set: "ユーザー名はすでに設定済みです。",
  banned: "このアカウントは利用停止されています。",
};

export async function setUsername(_: FormState, formData: FormData): Promise<FormState> {
  const { user } = await getSession();
  if (!user) redirect("/login");

  const raw = String(formData.get("username") ?? "").trim().replace(/^@/, "");
  if (!/^[A-Za-z0-9_]{3,15}$/.test(raw)) {
    return { error: USERNAME_ERRORS.invalid_username };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_username", { new_username: raw });
  if (error) {
    const key = Object.keys(USERNAME_ERRORS).find((k) => error.message.includes(k));
    return { error: key ? USERNAME_ERRORS[key] : "ユーザー名を設定できませんでした。" };
  }

  revalidatePath("/", "layout");
  redirect("/");
}

export async function createPost(_: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireActiveUser();

  const content = String(formData.get("content") ?? "").replace(/\r\n/g, "\n").trim();
  const length = [...content].length;
  if (length === 0) return { error: "投稿内容を入力してください。" };
  if (length > MAX_POST_LENGTH) {
    return { error: `${MAX_POST_LENGTH}文字以内で入力してください。` };
  }

  const supabase = await createClient();
  // user_id は常にサーバーが検証したセッションから設定（フォーム値は使わない）
  const { error } = await supabase.from("posts").insert({ user_id: user.id, content });
  if (error) return { error: "投稿できませんでした。時間をおいて再度お試しください。" };

  revalidatePath("/");
  return { ok: true };
}

/**
 * 投稿削除。実際の権限判定は RLS（本人 or 管理者）で行われる。
 * 削除件数が0なら権限なし／存在しないとして扱う。
 */
export async function deletePost(formData: FormData) {
  await requireActiveUser();
  const id = String(formData.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;

  const supabase = await createClient();
  await supabase.from("posts").delete().eq("id", id).select("id");

  revalidatePath("/");
  revalidatePath("/admin");
}
