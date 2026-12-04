import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import Avatar from "@/components/Avatar";
import { setBan } from "./actions";

export const metadata = { title: "管理" };

type UserRow = {
  id: string;
  username: string | null;
  display_name: string;
  avatar_url: string | null;
  is_banned: boolean;
  created_at: string;
};

export default async function AdminPage() {
  // サーバー側(DBの is_admin())で検証。管理者以外は "/" へリダイレクト。
  const { user } = await requireAdmin();

  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, username, display_name, avatar_url, is_banned, created_at")
    .order("created_at", { ascending: false })
    .limit(200);
  const users = (data ?? []) as UserRow[];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold">管理パネル</h1>
        <p className="mt-1 text-sm text-slate-500">
          ユーザーのBAN・解除ができます。投稿の削除はタイムライン上の「削除（管理者）」から行えます。
        </p>
      </div>

      <ul className="card divide-y divide-slate-100">
        {users.map((u) => {
          const self = u.id === user.id;
          return (
            <li key={u.id} className="flex items-center gap-3 p-4">
              <Avatar url={u.avatar_url} name={u.display_name || u.username || "?"} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{u.display_name || "(名前なし)"}</p>
                <p className="truncate text-xs text-aqua-600">
                  {u.username ? `@${u.username}` : "ユーザー名未設定"}
                </p>
              </div>
              {u.is_banned && (
                <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-bold text-brand-600">
                  BAN中
                </span>
              )}
              {self ? (
                <span className="text-xs text-slate-400">あなた</span>
              ) : (
                <form action={setBan}>
                  <input type="hidden" name="userId" value={u.id} />
                  <input type="hidden" name="banned" value={String(!u.is_banned)} />
                  <button className={u.is_banned ? "btn-ghost !px-3 !py-1.5 text-xs" : "btn-primary !px-3 !py-1.5 text-xs"}>
                    {u.is_banned ? "解除" : "BAN"}
                  </button>
                </form>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
