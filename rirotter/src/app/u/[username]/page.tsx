import Link from "next/link";
import { notFound } from "next/navigation";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { hydratePosts, type FeedItem } from "@/lib/posts";
import { mediaUrl } from "@/lib/media";
import Avatar from "@/components/Avatar";
import FollowButton from "@/components/FollowButton";
import RelationButtons from "@/components/RelationButtons";
import PostCard from "@/components/PostCard";
import PostContent from "@/components/PostContent";
import Tabs from "@/components/Tabs";
import { CalendarIcon, PinIcon } from "@/components/icons";

const PAGE_SIZE = 20;
const joinFmt = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", year: "numeric", month: "long" });

type ProfileRow = {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  header_url: string | null;
  bio: string;
  location: string;
  is_banned: boolean;
  created_at: string;
};

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  return { title: `@${username}` };
}

export default async function ProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ tab?: string; before?: string }>;
}) {
  const { username: rawName } = await params;
  const username = decodeURIComponent(rawName).toLowerCase();
  if (!/^[a-z0-9_]{3,15}$/.test(username)) notFound();

  const { user, isAdmin } = await requireActiveUser();
  const sp = await searchParams;
  const supabase = await createClient();

  const { data: p } = await supabase
    .from("profiles")
    .select("id, username, display_name, avatar_url, header_url, bio, location, is_banned, created_at")
    .eq("username", username)
    .maybeSingle();
  const profile = p as ProfileRow | null;
  if (!profile || (profile.is_banned && !isAdmin)) notFound();

  const self = profile.id === user.id;
  const tabKey = ["posts", "replies", "media", "likes"].includes(sp.tab ?? "") ? sp.tab! : "posts";
  const tab = tabKey === "likes" && !self ? "posts" : tabKey;
  const before = sp.before && !Number.isNaN(Date.parse(sp.before)) ? sp.before : null;

  const [postCount, followingCount, followerCount, rel] = await Promise.all([
    supabase.from("posts").select("id", { count: "exact", head: true }).eq("user_id", profile.id),
    supabase.from("follows").select("follower_id", { count: "exact", head: true }).eq("follower_id", profile.id),
    supabase.from("follows").select("follower_id", { count: "exact", head: true }).eq("following_id", profile.id),
    self
      ? Promise.resolve(null)
      : Promise.all([
          supabase.from("follows").select("follower_id").eq("follower_id", user.id).eq("following_id", profile.id).maybeSingle(),
          supabase.from("mutes").select("muted_id").eq("user_id", user.id).eq("muted_id", profile.id).maybeSingle(),
          supabase.from("blocks").select("blocked_id").eq("blocker_id", user.id).eq("blocked_id", profile.id).maybeSingle(),
          supabase.rpc("blocked_with", { other: profile.id }),
        ]),
  ]);

  const isFollowing = !!rel?.[0].data;
  const iMuted = !!rel?.[1].data;
  const iBlocked = !!rel?.[2].data;
  const hidden = !self && rel?.[3].data === true && !isAdmin; // どちらかがブロック

  // --- タブの中身 ---
  let content: React.ReactNode = null;
  if (!hidden) {
    if (tab === "media") {
      const { data } = await supabase
        .from("post_media")
        .select("id, post_id, path, created_at")
        .eq("user_id", profile.id)
        .lt("created_at", before ?? "9999-12-31T00:00:00Z")
        .order("created_at", { ascending: false })
        .limit(PAGE_SIZE + 1);
      const rows = (data ?? []) as { id: string; post_id: string; path: string; created_at: string }[];
      const page = rows.slice(0, PAGE_SIZE);
      content = (
        <>
          {page.length === 0 ? (
            <p className="card p-8 text-center text-sm text-muted">画像付きの投稿はまだありません。</p>
          ) : (
            <div className="grid grid-cols-3 gap-1 overflow-hidden rounded-2xl">
              {page.map((m) => (
                <Link key={m.id} href={`/post/${m.post_id}`} className="block aspect-square bg-sunken">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={mediaUrl(m.path)} alt="投稿画像" loading="lazy" className="h-full w-full object-cover" />
                </Link>
              ))}
            </div>
          )}
          {rows.length > PAGE_SIZE && (
            <div className="mt-4 text-center">
              <Link
                href={`/u/${username}?tab=media&before=${encodeURIComponent(page[page.length - 1].created_at)}`}
                className="btn-ghost"
              >
                もっと見る
              </Link>
            </div>
          )}
        </>
      );
    } else {
      const { data } = await supabase.rpc("profile_items", {
        target: profile.id,
        tab,
        before_at: before,
        lim: PAGE_SIZE + 1,
      });
      const rows = (data ?? []) as FeedItem[];
      const page = rows.slice(0, PAGE_SIZE);
      const posts = await hydratePosts(supabase, page, user.id);
      content = (
        <>
          {posts.length === 0 && (
            <p className="card p-8 text-center text-sm text-muted">
              {tab === "likes" ? "いいねした投稿はまだありません。" : tab === "replies" ? "返信はまだありません。" : "投稿はまだありません。"}
            </p>
          )}
          <div className="space-y-3">
            {posts.map((post) => (
              <PostCard key={`${post.id}-${post.repostedBy?.username ?? ""}`} post={post} currentUserId={user.id} isAdmin={isAdmin} />
            ))}
          </div>
          {rows.length > PAGE_SIZE && (
            <div className="mt-4 text-center">
              <Link
                href={`/u/${username}?tab=${tab}&before=${encodeURIComponent(page[page.length - 1].activity_at)}`}
                className="btn-ghost"
              >
                もっと見る
              </Link>
            </div>
          )}
        </>
      );
    }
  }

  const tabs = [
    { key: "posts", label: "投稿", href: `/u/${username}` },
    { key: "replies", label: "返信", href: `/u/${username}?tab=replies` },
    { key: "media", label: "画像", href: `/u/${username}?tab=media` },
    ...(self ? [{ key: "likes", label: "いいね", href: `/u/${username}?tab=likes` }] : []),
  ];

  return (
    <div className="space-y-4">
      <section className="card overflow-hidden">
        <div className="aspect-[3/1] w-full bg-gradient-to-r from-accent-400 to-second-500">
          {profile.header_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.header_url} alt="" className="h-full w-full object-cover" />
          )}
        </div>
        <div className="p-4">
          <div className="-mt-14 flex items-end justify-between gap-3">
            <div className="rounded-full border-4 border-surface bg-surface">
              <Avatar url={profile.avatar_url} name={profile.display_name || profile.username} size={88} />
            </div>
            <div className="pb-1">
              {self ? (
                <Link href="/settings/profile" className="btn-ghost">プロフィールを編集</Link>
              ) : iBlocked ? null : hidden ? null : (
                <FollowButton targetId={profile.id} initialFollowing={isFollowing} />
              )}
            </div>
          </div>

          <h1 className="mt-3 text-xl font-extrabold">{profile.display_name || profile.username}</h1>
          <p className="text-sm text-second-600">@{profile.username}</p>
          {profile.is_banned && <p className="mt-1 text-xs font-bold text-danger">このアカウントは利用停止中です</p>}

          {profile.bio && (
            <div className="mt-3">
              <PostContent text={profile.bio} />
            </div>
          )}

          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
            {profile.location && (
              <span className="inline-flex items-center gap-1"><PinIcon size={15} />{profile.location}</span>
            )}
            <span className="inline-flex items-center gap-1">
              <CalendarIcon size={15} />
              {joinFmt.format(new Date(profile.created_at))}から利用
            </span>
          </div>

          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <span><b className="tabular-nums">{postCount.count ?? 0}</b> <span className="text-muted">投稿</span></span>
            <Link href={`/u/${username}/connections?type=following`} className="hover:underline">
              <b className="tabular-nums">{followingCount.count ?? 0}</b> <span className="text-muted">フォロー中</span>
            </Link>
            <Link href={`/u/${username}/connections?type=followers`} className="hover:underline">
              <b className="tabular-nums">{followerCount.count ?? 0}</b> <span className="text-muted">フォロワー</span>
            </Link>
          </div>

          {!self && (!hidden || iBlocked) && (
            <div className="mt-4 border-t border-line pt-3">
              <RelationButtons targetId={profile.id} username={profile.username} muted={iMuted} blocked={iBlocked} />
            </div>
          )}
        </div>
      </section>

      {hidden ? (
        <p className="card p-8 text-center text-sm text-muted">
          {iBlocked ? "このアカウントをブロックしています。" : "このアカウントの投稿は表示できません。"}
        </p>
      ) : (
        <>
          <Tabs tabs={tabs} current={tab} />
          {content}
        </>
      )}
    </div>
  );
}
