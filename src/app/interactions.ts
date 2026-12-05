"use server";

import { revalidatePath } from "next/cache";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type ActionResult = { ok: boolean; error?: string };

const UUID_RE = /^[0-9a-f-]{36}$/i;
const FAIL: ActionResult = { ok: false, error: "操作できませんでした。" };

type Table = "likes" | "reposts" | "bookmarks";

/**
 * likes / reposts / bookmarks の on/off を冪等に切り替える。
 * 権限は RLS（user_id = 自分 / 見える投稿のみ / 有効ユーザー）で強制される。
 * user_id はセッションから決め、クライアント値は使わない。
 */
async function setPostFlag(table: Table, postId: string, on: boolean): Promise<ActionResult> {
  const { user } = await requireActiveUser();
  if (!UUID_RE.test(postId)) return FAIL;
  const supabase = await createClient();

  if (on) {
    const { error } = await supabase.from(table).insert({ user_id: user.id, post_id: postId });
    // 23505 = すでに存在（二重タップ）。結果は同じなので成功扱い。
    if (error && error.code !== "23505") return FAIL;
  } else {
    const { error } = await supabase.from(table).delete().eq("user_id", user.id).eq("post_id", postId);
    if (error) return FAIL;
  }
  return { ok: true };
}

export async function setLike(postId: string, on: boolean) {
  return setPostFlag("likes", postId, on);
}
export async function setRepost(postId: string, on: boolean) {
  const r = await setPostFlag("reposts", postId, on);
  if (r.ok) revalidatePath("/");
  return r;
}
export async function setBookmark(postId: string, on: boolean) {
  const r = await setPostFlag("bookmarks", postId, on);
  if (r.ok) revalidatePath("/bookmarks");
  return r;
}

export async function setFollow(targetId: string, on: boolean): Promise<ActionResult> {
  const { user } = await requireActiveUser();
  if (!UUID_RE.test(targetId) || targetId === user.id) return FAIL;
  const supabase = await createClient();

  if (on) {
    const { error } = await supabase
      .from("follows")
      .insert({ follower_id: user.id, following_id: targetId });
    if (error && error.code !== "23505") return FAIL;
  } else {
    const { error } = await supabase
      .from("follows")
      .delete()
      .eq("follower_id", user.id)
      .eq("following_id", targetId);
    if (error) return FAIL;
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** ミュート/ブロックの追加・解除（クライアントからはフォーム or ボタン経由） */
async function setRelation(table: "mutes" | "blocks", targetId: string, on: boolean): Promise<ActionResult> {
  const { user } = await requireActiveUser();
  if (!UUID_RE.test(targetId) || targetId === user.id) return FAIL;
  const supabase = await createClient();

  if (table === "mutes") {
    if (on) {
      const { error } = await supabase.from("mutes").insert({ user_id: user.id, muted_id: targetId });
      if (error && error.code !== "23505") return FAIL;
    } else {
      const { error } = await supabase.from("mutes").delete().eq("user_id", user.id).eq("muted_id", targetId);
      if (error) return FAIL;
    }
  } else {
    if (on) {
      const { error } = await supabase.from("blocks").insert({ blocker_id: user.id, blocked_id: targetId });
      if (error && error.code !== "23505") return FAIL;
    } else {
      const { error } = await supabase.from("blocks").delete().eq("blocker_id", user.id).eq("blocked_id", targetId);
      if (error) return FAIL;
    }
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setMute(targetId: string, on: boolean) {
  return setRelation("mutes", targetId, on);
}
export async function setBlock(targetId: string, on: boolean) {
  return setRelation("blocks", targetId, on);
}

/** <form action> から使う解除ボタン用 */
export async function unmuteForm(formData: FormData) {
  await setRelation("mutes", String(formData.get("userId") ?? ""), false);
}
export async function unblockForm(formData: FormData) {
  await setRelation("blocks", String(formData.get("userId") ?? ""), false);
}

export async function markNotificationsRead() {
  const { user } = await requireActiveUser();
  const supabase = await createClient();
  await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .is("read_at", null);
  revalidatePath("/", "layout");
}
