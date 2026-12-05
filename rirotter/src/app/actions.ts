"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSession, requireActiveUser } from "@/lib/auth";

export type FormState = { error?: string; ok?: boolean; id?: string };

const MAX_POST_LENGTH = 280;
const UUID_RE = /^[0-9a-f-]{36}$/i;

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

const POST_ERRORS: Record<string, string> = {
  too_long: `${MAX_POST_LENGTH}文字以内で入力してください。`,
  empty: "投稿内容を入力するか、画像を添付してください。",
  too_many_media: "画像は4枚までです。",
  invalid_media: "画像を処理できませんでした。もう一度お試しください。",
  target_unavailable: "返信・引用先の投稿が見つかりません。",
  rate_limited: "短時間に投稿しすぎです。しばらくしてからお試しください。",
  forbidden: "この操作はできません。",
  not_found: "投稿が見つかりません。",
};

function postError(message: string, fallback: string) {
  const key = Object.keys(POST_ERRORS).find((k) => message.includes(k));
  return key ? POST_ERRORS[key] : fallback;
}

/**
 * 投稿・返信・引用。DB の create_post() が本人確認・BAN・ブロック・画像の所有権を検証する。
 * user_id はフォーム値ではなくセッションから決まる（関数内で auth.uid() を使用）。
 */
export async function createPost(_: FormState, formData: FormData): Promise<FormState> {
  await requireActiveUser();

  const content = String(formData.get("content") ?? "").replace(/\r\n/g, "\n").trim();
  if ([...content].length > MAX_POST_LENGTH) {
    return { error: `${MAX_POST_LENGTH}文字以内で入力してください。` };
  }

  const replyTo = String(formData.get("replyTo") ?? "");
  const quoteOf = String(formData.get("quoteOf") ?? "");
  if ((replyTo && !UUID_RE.test(replyTo)) || (quoteOf && !UUID_RE.test(quoteOf))) {
    return { error: "不正なリクエストです。" };
  }

  let media: string[] = [];
  try {
    const parsed = JSON.parse(String(formData.get("media") ?? "[]"));
    if (Array.isArray(parsed)) media = parsed.filter((x): x is string => typeof x === "string");
  } catch {
    return { error: "不正なリクエストです。" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_post", {
    p_content: content,
    p_reply_to: replyTo || null,
    p_quote_of: quoteOf || null,
    p_media: media,
  });
  if (error) return { error: postError(error.message, "投稿できませんでした。時間をおいて再度お試しください。") };

  revalidatePath("/");
  if (replyTo) revalidatePath(`/post/${replyTo}`);
  return { ok: true, id: data as string };
}

/** 投稿の編集（本人のみ）。変更前の本文は編集履歴に保存される。 */
export async function editPost(_: FormState, formData: FormData): Promise<FormState> {
  await requireActiveUser();
  const id = String(formData.get("id") ?? "");
  if (!UUID_RE.test(id)) return { error: "不正なリクエストです。" };

  const content = String(formData.get("content") ?? "");
  if ([...content.trim()].length > MAX_POST_LENGTH) {
    return { error: `${MAX_POST_LENGTH}文字以内で入力してください。` };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("edit_post", { target: id, new_content: content });
  if (error) return { error: postError(error.message, "編集できませんでした。") };

  revalidatePath("/", "layout");
  redirect(`/post/${id}`);
}

/**
 * 投稿削除。実際の権限判定は RLS（本人 or 管理者）で行われる。
 * 本人の投稿なら、添付画像ファイルも（自分のフォルダなので）あわせて削除する。
 */
export async function deletePost(formData: FormData) {
  await requireActiveUser();
  const id = String(formData.get("id") ?? "");
  if (!UUID_RE.test(id)) return;

  const supabase = await createClient();
  const { data: media } = await supabase.from("post_media").select("path").eq("post_id", id);
  const { data: deleted } = await supabase.from("posts").delete().eq("id", id).select("id");

  if (deleted && deleted.length > 0 && media && media.length > 0) {
    // 他人の投稿(管理者削除)の場合は Storage の RLS で拒否されるだけ（無害）
    await supabase.storage.from("media").remove(media.map((m) => m.path as string));
  }

  revalidatePath("/", "layout");
}
