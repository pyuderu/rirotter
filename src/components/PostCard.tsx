import { deletePost } from "@/app/actions";
import Avatar from "./Avatar";

export type PostRow = {
  id: string;
  user_id: string;
  content: string;
  created_at: string;
  profiles: {
    username: string | null;
    display_name: string;
    avatar_url: string | null;
  } | null;
};

const dateFmt = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export default function PostCard({
  post,
  currentUserId,
  isAdmin,
}: {
  post: PostRow;
  currentUserId: string;
  isAdmin: boolean;
}) {
  const author = post.profiles;
  const mine = post.user_id === currentUserId;
  // 表示制御のみ。実際の削除権限は RLS(サーバー側)で強制される。
  const canDelete = mine || isAdmin;

  return (
    <article className="card flex gap-3 p-4">
      <Avatar url={author?.avatar_url ?? null} name={author?.display_name || author?.username || "?"} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="truncate text-sm font-bold">
            {author?.display_name || author?.username}
          </span>
          <span className="shrink-0 text-xs text-aqua-600">@{author?.username}</span>
          <time className="ml-auto shrink-0 text-xs text-slate-400" dateTime={post.created_at}>
            {dateFmt.format(new Date(post.created_at))}
          </time>
        </div>
        <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-relaxed">
          {post.content}
        </p>
        {canDelete && (
          <form action={deletePost} className="mt-2 flex justify-end">
            <input type="hidden" name="id" value={post.id} />
            <button className="text-xs text-slate-400 transition hover:text-brand-600">
              {mine ? "削除" : "削除（管理者）"}
            </button>
          </form>
        )}
      </div>
    </article>
  );
}
