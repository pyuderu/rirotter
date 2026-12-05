"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isOwnMediaUrl } from "@/lib/media";
import type { FormState } from "@/app/actions";

const PROFILE_ERRORS: Record<string, string> = {
  invalid_display_name: "表示名は1〜50文字で入力してください。",
  invalid_bio: "自己紹介は160文字以内で入力してください。",
  invalid_location: "所在地は30文字以内で入力してください。",
  invalid_image: "画像を設定できませんでした。",
  forbidden: "この操作はできません。",
};

/**
 * プロフィール更新。画像は先にブラウザから自分のフォルダへアップロード済みで、
 * ここでは URL を受け取り、(1) サーバーで自分のフォルダか検証 (2) DB関数でも再検証する。
 */
export async function updateProfile(_: FormState, formData: FormData): Promise<FormState> {
  const { user, profile } = await requireActiveUser();

  const displayName = String(formData.get("display_name") ?? "");
  const bio = String(formData.get("bio") ?? "").replace(/\r\n/g, "\n");
  const location = String(formData.get("location") ?? "");

  const pick = (field: "avatar" | "header", current: string | null): string | null | "invalid" => {
    if (formData.get(`remove_${field}`) === "1") return null;
    const v = String(formData.get(`${field}_url`) ?? "");
    if (!v) return current;
    if (v === current) return current;
    return isOwnMediaUrl(v, user.id) ? v : "invalid";
  };
  const avatar = pick("avatar", profile.avatar_url);
  const header = pick("header", profile.header_url);
  if (avatar === "invalid" || header === "invalid") return { error: PROFILE_ERRORS.invalid_image };

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_profile", {
    p_display_name: displayName,
    p_bio: bio,
    p_location: location,
    p_avatar_url: avatar,
    p_header_url: header,
  });
  if (error) {
    const key = Object.keys(PROFILE_ERRORS).find((k) => error.message.includes(k));
    return { error: key ? PROFILE_ERRORS[key] : "プロフィールを保存できませんでした。" };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function addMutedWord(formData: FormData) {
  const { user } = await requireActiveUser();
  const word = String(formData.get("word") ?? "").trim();
  if ([...word].length < 1 || [...word].length > 50) return;
  const supabase = await createClient();
  // 重複(23505)や上限超過(RLS)は黙って無視
  await supabase.from("muted_words").insert({ user_id: user.id, word });
  revalidatePath("/", "layout");
}

export async function removeMutedWord(formData: FormData) {
  const { user } = await requireActiveUser();
  const id = String(formData.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const supabase = await createClient();
  await supabase.from("muted_words").delete().eq("id", id).eq("user_id", user.id);
  revalidatePath("/", "layout");
}

/**
 * アカウント削除。ユーザー名の入力一致を確認し、(1) ストレージの自分の画像を削除
 * (2) DB関数 delete_my_account() で auth.users を削除（投稿・いいね等は cascade で全削除）
 * (3) セッション破棄。復元できない。
 */
export async function deleteAccount(_: FormState, formData: FormData): Promise<FormState> {
  const { user, profile } = await requireActiveUser();
  const confirm = String(formData.get("confirm") ?? "").trim().replace(/^@/, "").toLowerCase();
  if (confirm !== profile.username) {
    return { error: "確認用のユーザー名が一致しません。" };
  }

  const supabase = await createClient();

  // 画像ファイルの削除（失敗してもアカウント削除は続行）
  try {
    for (let i = 0; i < 20; i++) {
      const { data: files } = await supabase.storage.from("media").list(user.id, { limit: 100 });
      if (!files || files.length === 0) break;
      await supabase.storage.from("media").remove(files.map((f) => `${user.id}/${f.name}`));
      if (files.length < 100) break;
    }
  } catch {
    /* noop */
  }

  const { error } = await supabase.rpc("delete_my_account");
  if (error) return { error: "アカウントを削除できませんでした。時間をおいて再度お試しください。" };

  await supabase.auth.signOut({ scope: "local" });
  redirect("/login?deleted=1");
}
