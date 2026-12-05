import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Profile = {
  id: string;
  username: string | null;
  display_name: string;
  avatar_url: string | null;
  header_url: string | null;
  bio: string;
  location: string;
  is_banned: boolean;
};

/**
 * 現在のセッション情報。リクエスト内でキャッシュされる。
 * isAdmin は DB の is_admin() (SECURITY DEFINER) の結果であり、
 * クライアントから送られた値は一切使わない。
 */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { user: null, profile: null, isAdmin: false };

  const [{ data: profile }, { data: isAdmin }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, username, display_name, avatar_url, header_url, bio, location, is_banned")
      .eq("id", user.id)
      .maybeSingle(),
    supabase.rpc("is_admin"),
  ]);

  return {
    user,
    profile: (profile as Profile | null) ?? null,
    isAdmin: isAdmin === true,
  };
});

/** ログイン済み・BANなし・ユーザー名設定済みであることを要求する。 */
export async function requireActiveUser() {
  const session = await getSession();
  if (!session.user || !session.profile) redirect("/login");
  if (session.profile.is_banned) redirect("/banned");
  if (!session.profile.username) redirect("/onboarding");
  return { ...session, user: session.user, profile: session.profile };
}

/** 管理者であることをサーバー側(DB)で検証する。 */
export async function requireAdmin() {
  const session = await requireActiveUser();
  if (!session.isAdmin) redirect("/");
  return session;
}
