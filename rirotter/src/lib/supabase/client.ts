import { createBrowserClient } from "@supabase/ssr";

/** ブラウザ用。画像アップロード専用（RLS/Storage ポリシーで本人フォルダのみ書き込み可）。 */
export function createBrowserSupabase() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
