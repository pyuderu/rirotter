import "server-only";
import type { createClient } from "@/lib/supabase/server";

type Supa = Awaited<ReturnType<typeof createClient>>;

export type Author = { username: string | null; display_name: string; avatar_url: string | null };

export type RawPost = {
  id: string;
  user_id: string;
  content: string;
  created_at: string;
  edited_at: string | null;
  reply_to_id: string | null;
  quote_of_id: string | null;
  is_quote: boolean;
  like_count: number;
  repost_count: number;
  reply_count: number;
  quote_count: number;
  profiles: Author | null;
  post_media: { path: string; sort_order: number }[];
};

export type FeedPost = RawPost & {
  liked: boolean;
  reposted: boolean;
  bookmarked: boolean;
  /** 引用投稿のとき: 元投稿。見えない/削除済みなら null（is_quote が true のまま） */
  quote: RawPost | null;
  replyToUsername: string | null;
  repostedBy: { username: string | null; display_name: string } | null;
  activityAt: string;
};

export type FeedItem = { post_id: string; activity_at: string; reposter_id: string | null };

export const POST_SELECT =
  "id, user_id, content, created_at, edited_at, reply_to_id, quote_of_id, is_quote, like_count, repost_count, reply_count, quote_count, profiles(username, display_name, avatar_url), post_media(path, sort_order)";

const sortMedia = (p: RawPost): RawPost => ({
  ...p,
  post_media: [...(p.post_media ?? [])].sort((a, b) => a.sort_order - b.sort_order),
});

/**
 * フィード項目(post_id の並び)から表示用の投稿データを組み立てる。
 * 見えない投稿（ブロック・BAN・削除）は RLS により取得されず、静かに除外される。
 */
export async function hydratePosts(
  supabase: Supa,
  items: FeedItem[],
  viewerId: string,
): Promise<FeedPost[]> {
  if (items.length === 0) return [];
  const ids = [...new Set(items.map((i) => i.post_id))];

  const { data: postRows } = await supabase.from("posts").select(POST_SELECT).in("id", ids);
  const posts = new Map(((postRows ?? []) as unknown as RawPost[]).map((p) => [p.id, sortMedia(p)]));

  const quoteIds = [
    ...new Set([...posts.values()].map((p) => p.quote_of_id).filter((x): x is string => !!x)),
  ];
  const parentIds = [
    ...new Set([...posts.values()].map((p) => p.reply_to_id).filter((x): x is string => !!x)),
  ];
  const reposterIds = [
    ...new Set(items.map((i) => i.reposter_id).filter((x): x is string => !!x)),
  ];

  const [likes, reposts, bookmarks, quotes, parents, reposters] = await Promise.all([
    supabase.from("likes").select("post_id").eq("user_id", viewerId).in("post_id", ids),
    supabase.from("reposts").select("post_id").eq("user_id", viewerId).in("post_id", ids),
    supabase.from("bookmarks").select("post_id").eq("user_id", viewerId).in("post_id", ids),
    quoteIds.length
      ? supabase.from("posts").select(POST_SELECT).in("id", quoteIds)
      : Promise.resolve({ data: [] }),
    parentIds.length
      ? supabase.from("posts").select("id, profiles(username)").in("id", parentIds)
      : Promise.resolve({ data: [] }),
    reposterIds.length
      ? supabase.from("profiles").select("id, username, display_name").in("id", reposterIds)
      : Promise.resolve({ data: [] }),
  ]);

  const set = (r: { data: unknown }) =>
    new Set(((r.data ?? []) as { post_id: string }[]).map((x) => x.post_id));
  const likedSet = set(likes);
  const repostedSet = set(reposts);
  const bookmarkedSet = set(bookmarks);
  const quoteMap = new Map(
    ((quotes.data ?? []) as unknown as RawPost[]).map((p) => [p.id, sortMedia(p)]),
  );
  const parentMap = new Map(
    ((parents.data ?? []) as unknown as { id: string; profiles: { username: string | null } | null }[]).map(
      (p) => [p.id, p.profiles?.username ?? null],
    ),
  );
  const reposterMap = new Map(
    ((reposters.data ?? []) as { id: string; username: string | null; display_name: string }[]).map(
      (p) => [p.id, p],
    ),
  );

  const out: FeedPost[] = [];
  for (const item of items) {
    const p = posts.get(item.post_id);
    if (!p) continue;
    const rp = item.reposter_id ? reposterMap.get(item.reposter_id) : null;
    out.push({
      ...p,
      liked: likedSet.has(p.id),
      reposted: repostedSet.has(p.id),
      bookmarked: bookmarkedSet.has(p.id),
      quote: p.quote_of_id ? (quoteMap.get(p.quote_of_id) ?? null) : null,
      replyToUsername: p.reply_to_id ? (parentMap.get(p.reply_to_id) ?? null) : null,
      repostedBy: rp ? { username: rp.username, display_name: rp.display_name } : null,
      activityAt: item.activity_at,
    });
  }
  return out;
}

/** 投稿IDの配列(新しい順など並び済み)から FeedItem を作る */
export const itemsFromIds = (rows: { id: string; created_at: string }[]): FeedItem[] =>
  rows.map((r) => ({ post_id: r.id, activity_at: r.created_at, reposter_id: null }));

/** 自分のミュート設定（返信一覧など、SQL関数を通らない一覧のフィルタ用） */
export async function getMuteFilter(supabase: Supa, viewerId: string) {
  const [users, words] = await Promise.all([
    supabase.from("mutes").select("muted_id").eq("user_id", viewerId),
    supabase.from("muted_words").select("word").eq("user_id", viewerId),
  ]);
  const userIds = new Set(((users.data ?? []) as { muted_id: string }[]).map((r) => r.muted_id));
  const wordList = ((words.data ?? []) as { word: string }[]).map((r) => r.word.toLowerCase());
  return (p: { user_id: string; content: string }) =>
    !userIds.has(p.user_id) && !wordList.some((w) => p.content.toLowerCase().includes(w));
}
