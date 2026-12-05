import Link from "next/link";
import Avatar from "./Avatar";

export type UserLite = {
  id: string;
  username: string | null;
  display_name: string;
  avatar_url: string | null;
  bio?: string;
};

export default function UserRow({ user, right }: { user: UserLite; right?: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 p-4">
      <Link href={`/u/${user.username}`} className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar url={user.avatar_url} name={user.display_name || user.username || "?"} />
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">{user.display_name || "(名前なし)"}</p>
          <p className="truncate text-xs text-second-600">@{user.username}</p>
          {user.bio ? <p className="mt-0.5 line-clamp-1 text-xs text-muted">{user.bio}</p> : null}
        </div>
      </Link>
      {right}
    </li>
  );
}
