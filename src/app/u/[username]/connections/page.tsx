import Link from "next/link";
import { notFound } from "next/navigation";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import Tabs from "@/components/Tabs";
import UserRow, { type UserLite } from "@/components/UserRow";

export const metadata = { title: "フォロー / フォロワー" };

const PAGE_SIZE = 30;

type Row = { created_at: string; profiles: UserLite | null };

export default async function ConnectionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ type?: string; before?: string }>;
}) {
  const { username: rawName } = await params;
  const username = decodeURIComponent(rawName).toLowerCase();
  if (!/^[a-z0-9_]{3,15}$/.test(username)) notFound();
  await requireActiveUser();
  const { type, before } = await searchParams;
  const kind = type === "followers" ? "followers" : "following";

  const supabase = await createClient();
  const { data: target } = await supabase
    .from("profiles")
    .select("id, display_name")
    .eq("username", username)
    .maybeSingle();
  if (!target) notFound();

  // follows には profiles への FK が2本あるため、埋め込みは FK 名で明示する
  const embed =
    kind === "following"
      ? "profiles!follows_following_id_fkey(id, username, display_name, avatar_url, bio, is_banned)"
      : "profiles!follows_follower_id_fkey(id, username, display_name, avatar_url, bio, is_banned)";
  let q = supabase
    .from("follows")
    .select(`created_at, ${embed}`)
    .eq(kind === "following" ? "follower_id" : "following_id", target.id)
    .order("created_at", { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (before && !Number.isNaN(Date.parse(before))) q = q.lt("created_at", before);

  const { data } = await q;
  const rows = (data ?? []) as unknown as (Row & { profiles: (UserLite & { is_banned?: boolean }) | null })[];
  const page = rows.slice(0, PAGE_SIZE);
  const users = page.filter((r) => r.profiles && !r.profiles.is_banned && r.profiles.username);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-extrabold">{target.display_name || `@${username}`}</h1>
        <Link href={`/u/${username}`} className="btn-ghost !px-3 !py-1.5 text-xs">プロフィールに戻る</Link>
      </div>
      <Tabs
        current={kind}
        tabs={[
          { key: "following", label: "フォロー中", href: `/u/${username}/connections?type=following` },
          { key: "followers", label: "フォロワー", href: `/u/${username}/connections?type=followers` },
        ]}
      />
      {users.length === 0 ? (
        <p className="card p-8 text-center text-sm text-muted">まだいません。</p>
      ) : (
        <ul className="card divide-y divide-line">
          {users.map((r) => (
            <UserRow key={r.profiles!.id} user={r.profiles!} />
          ))}
        </ul>
      )}
      {rows.length > PAGE_SIZE && (
        <div className="text-center">
          <Link
            href={`/u/${username}/connections?type=${kind}&before=${encodeURIComponent(page[page.length - 1].created_at)}`}
            className="btn-ghost"
          >
            もっと見る
          </Link>
        </div>
      )}
    </div>
  );
}
