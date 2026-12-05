import Link from "next/link";
import Avatar from "./Avatar";
import MediaGrid from "./MediaGrid";
import PostActions from "./PostActions";
import PostContent from "./PostContent";
import PostMenu from "./PostMenu";
import { RepeatIcon } from "./icons";
import type { FeedPost, RawPost } from "@/lib/posts";

// Phase 1 互換: 他ファイルが PostRow を import しても動くよう型を残す
export type PostRow = FeedPost;

const dateFmt = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function QuoteEmbed({ quote }: { quote: RawPost | null }) {
  if (!quote) {
    return (
      <div className="mt-2 rounded-xl border border-line bg-sunken p-3 text-sm text-muted">
        引用元の投稿は削除されたか、表示できません。
      </div>
    );
  }
  const a = quote.profiles;
  return (
    <Link
      href={`/post/${quote.id}`}
      className="mt-2 block rounded-xl border border-line p-3 transition hover:bg-hover"
    >
      <div className="flex items-center gap-2">
        <Avatar url={a?.avatar_url ?? null} name={a?.display_name || a?.username || "?"} size={20} />
        <span className="truncate text-sm font-bold">{a?.display_name || a?.username}</span>
        <span className="shrink-0 text-xs text-second-600">@{a?.username}</span>
      </div>
      {quote.content && (
        <p className="mt-1 line-clamp-4 whitespace-pre-wrap break-words text-sm">{quote.content}</p>
      )}
      {quote.post_media.length > 0 && (
        <p className="mt-1 text-xs text-muted">画像 {quote.post_media.length} 枚</p>
      )}
    </Link>
  );
}

export default function PostCard({
  post,
  currentUserId,
  isAdmin,
  hideActions = false,
}: {
  post: FeedPost;
  currentUserId: string;
  isAdmin: boolean;
  hideActions?: boolean;
}) {
  const author = post.profiles;
  const mine = post.user_id === currentUserId;
  const username = author?.username ?? "";

  return (
    <article className="card p-4">
      {post.repostedBy && (
        <p className="mb-2 flex items-center gap-1.5 pl-1 text-xs font-bold text-muted">
          <RepeatIcon size={14} />
          <Link href={`/u/${post.repostedBy.username}`} className="hover:underline">
            {post.repostedBy.display_name || post.repostedBy.username}
          </Link>
          がリポスト
        </p>
      )}
      <div className="flex gap-3">
        <Link href={`/u/${username}`} className="shrink-0" aria-label={`${author?.display_name}のプロフィール`}>
          <Avatar url={author?.avatar_url ?? null} name={author?.display_name || username || "?"} />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Link href={`/u/${username}`} className="flex min-w-0 items-baseline gap-2 hover:underline">
              <span className="truncate text-sm font-bold">{author?.display_name || username}</span>
              <span className="shrink-0 text-xs text-second-600">@{username}</span>
            </Link>
            <Link
              href={`/post/${post.id}`}
              className="ml-auto shrink-0 text-xs text-faint hover:underline"
            >
              <time dateTime={post.created_at}>{dateFmt.format(new Date(post.created_at))}</time>
            </Link>
            <PostMenu
              postId={post.id}
              authorId={post.user_id}
              authorUsername={username}
              mine={mine}
              isAdmin={isAdmin}
            />
          </div>

          {post.reply_to_id && (
            <p className="mt-0.5 text-xs text-muted">
              {post.replyToUsername ? (
                <>
                  <Link href={`/u/${post.replyToUsername}`} className="text-second-600 hover:underline">
                    @{post.replyToUsername}
                  </Link>{" "}
                  への返信
                </>
              ) : (
                "返信"
              )}
            </p>
          )}

          {post.content && (
            <div className="mt-1">
              <PostContent text={post.content} />
            </div>
          )}
          <MediaGrid media={post.post_media} />
          {post.is_quote && <QuoteEmbed quote={post.quote} />}

          {post.edited_at && (
            <Link
              href={`/post/${post.id}/history`}
              className="mt-1 inline-block text-xs text-muted hover:underline"
            >
              編集済み
            </Link>
          )}

          {!hideActions && (
            <PostActions
              postId={post.id}
              replyCount={post.reply_count}
              repostCount={post.repost_count}
              quoteCount={post.quote_count}
              likeCount={post.like_count}
              liked={post.liked}
              reposted={post.reposted}
              bookmarked={post.bookmarked}
            />
          )}
        </div>
      </div>
    </article>
  );
}
