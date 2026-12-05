import Link from "next/link";
import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import Avatar from "@/components/Avatar";
import MarkRead from "@/components/MarkRead";
import { BellIcon, HeartIcon, PencilIcon, RepeatIcon, ReplyIcon, UserIcon } from "@/components/icons";

export const metadata = { title: "通知" };

const PAGE_SIZE = 30;

type Notif = {
  id: string;
  actor_id: string;
  type: "like" | "reply" | "quote" | "repost" | "follow";
  post_id: string | null;
  created_at: string;
  read_at: string | null;
};

const fmt = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });

const META = {
  like: { label: "があなたの投稿にいいねしました", Icon: HeartIcon, color: "text-brand-500" },
  repost: { label: "があなたの投稿をリポストしました", Icon: RepeatIcon, color: "text-second-600" },
  reply: { label: "があなたの投稿に返信しました", Icon: ReplyIcon, color: "text-second-600" },
  quote: { label: "があなたの投稿を引用しました", Icon: PencilIcon, color: "text-second-600" },
  follow: { label: "があなたをフォローしました", Icon: UserIcon, color: "text-accent-600" },
} as const;

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ before?: string }>;
}) {
  const { user } = await requireActiveUser();
  const { before } = await searchParams;
  const supabase = await createClient();

  const { data } = await supabase.rpc("notification_items", {
    before_at: before && !Number.isNaN(Date.parse(before)) ? before : null,
    lim: PAGE_SIZE + 1,
  });
  const rows = (data ?? []) as Notif[];
  const page = rows.slice(0, PAGE_SIZE);

  const actorIds = [...new Set(page.map((n) => n.actor_id))];
  const postIds = [...new Set(page.map((n) => n.post_id).filter((x): x is string => !!x))];
  const [actors, posts] = await Promise.all([
    actorIds.length
      ? supabase.from("profiles").select("id, username, display_name, avatar_url").in("id", actorIds)
      : Promise.resolve({ data: [] }),
    postIds.length
      ? supabase.from("posts").select("id, content, post_media(path)").in("id", postIds)
      : Promise.resolve({ data: [] }),
  ]);
  const actorMap = new Map(
    ((actors.data ?? []) as { id: string; username: string | null; display_name: string; avatar_url: string | null }[]).map((a) => [a.id, a]),
  );
  const postMap = new Map(
    ((posts.data ?? []) as unknown as { id: string; content: string; post_media: unknown[] }[]).map((p) => [p.id, p]),
  );

  const unread = page.some((n) => !n.read_at);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">通知</h1>
      {unread && <MarkRead />}

      {page.length === 0 ? (
        <div className="card p-10 text-center text-sm text-muted">
          <BellIcon size={28} className="mx-auto mb-2 text-faint" />
          まだ通知はありません。
        </div>
      ) : (
        <ul className="card divide-y divide-line overflow-hidden">
          {page.map((n) => {
            const actor = actorMap.get(n.actor_id);
            if (!actor) return null;
            const m = META[n.type];
            const post = n.post_id ? postMap.get(n.post_id) : undefined;
            const href = n.type === "follow" ? `/u/${actor.username}` : n.post_id ? `/post/${n.post_id}` : `/u/${actor.username}`;
            const excerpt = post ? post.content || (post.post_media.length ? "（画像）" : "") : "";
            return (
              <li key={n.id} className={n.read_at ? "" : "bg-accent-50"}>
                <Link href={href} className="flex gap-3 p-4 transition hover:bg-hover">
                  <span className={`mt-1 shrink-0 ${m.color}`}><m.Icon size={20} filled /></span>
                  <div className="min-w-0 flex-1">
                    <Avatar url={actor.avatar_url} name={actor.display_name || actor.username || "?"} size={32} />
                    <p className="mt-1 text-sm">
                      <b>{actor.display_name || actor.username}</b>
                      <span className="text-muted"> {m.label}</span>
                    </p>
                    {excerpt && (
                      <p className="mt-1 line-clamp-2 whitespace-pre-wrap break-words text-sm text-muted">{excerpt}</p>
                    )}
                    <time className="mt-1 block text-xs text-faint" dateTime={n.created_at}>
                      {fmt.format(new Date(n.created_at))}
                    </time>
                  </div>
                  {!n.read_at && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-accent-500" aria-label="未読" />}
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {rows.length > PAGE_SIZE && (
        <div className="text-center">
          <Link href={`/notifications?before=${encodeURIComponent(page[page.length - 1].created_at)}`} className="btn-ghost">
            もっと見る
          </Link>
        </div>
      )}
    </div>
  );
}
