import { requireActiveUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import UserRow, { type UserLite } from "@/components/UserRow";
import { unblockForm, unmuteForm } from "@/app/interactions";
import { addMutedWord, removeMutedWord } from "../actions";

export const metadata = { title: "ミュート・ブロック" };

async function profilesFor(supabase: Awaited<ReturnType<typeof createClient>>, ids: string[]) {
  if (ids.length === 0) return [] as UserLite[];
  const { data } = await supabase
    .from("profiles")
    .select("id, username, display_name, avatar_url")
    .in("id", ids);
  return ((data ?? []) as UserLite[]).filter((u) => u.username);
}

export default async function SafetyPage() {
  const { user } = await requireActiveUser();
  const supabase = await createClient();

  const [words, mutes, blocks] = await Promise.all([
    supabase.from("muted_words").select("id, word").eq("user_id", user.id).order("created_at", { ascending: false }),
    supabase.from("mutes").select("muted_id").eq("user_id", user.id).order("created_at", { ascending: false }),
    supabase.from("blocks").select("blocked_id").eq("blocker_id", user.id).order("created_at", { ascending: false }),
  ]);
  const [mutedUsers, blockedUsers] = await Promise.all([
    profilesFor(supabase, ((mutes.data ?? []) as { muted_id: string }[]).map((r) => r.muted_id)),
    profilesFor(supabase, ((blocks.data ?? []) as { blocked_id: string }[]).map((r) => r.blocked_id)),
  ]);
  const wordList = (words.data ?? []) as { id: string; word: string }[];

  const section = "card overflow-hidden";
  const h2 = "border-b border-line px-4 py-3 text-base font-extrabold";

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-extrabold">ミュート・ブロック</h1>

      <section className={section}>
        <h2 className={h2}>ミュートワード</h2>
        <div className="space-y-3 p-4">
          <p className="text-xs text-muted">
            含まれる投稿を、タイムライン・検索・通知から隠します（大文字小文字は区別しません。最大100件）。
          </p>
          <form action={addMutedWord} className="flex gap-2">
            <input name="word" required maxLength={50} placeholder="隠したい言葉" className="input" aria-label="ミュートワード" />
            <button className="btn-primary shrink-0">追加</button>
          </form>
          {wordList.length === 0 ? (
            <p className="text-sm text-muted">登録されていません。</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {wordList.map((w) => (
                <li key={w.id}>
                  <form action={removeMutedWord} className="inline-flex items-center gap-1 rounded-full border border-line bg-sunken py-1 pl-3 pr-1 text-sm">
                    <input type="hidden" name="id" value={w.id} />
                    <span className="break-all">{w.word}</span>
                    <button className="rounded-full px-2 text-muted hover:text-danger" aria-label={`${w.word} を削除`}>×</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className={section}>
        <h2 className={h2}>ミュート中のアカウント</h2>
        {mutedUsers.length === 0 ? (
          <p className="p-4 text-sm text-muted">ミュート中のアカウントはありません。</p>
        ) : (
          <ul className="divide-y divide-line">
            {mutedUsers.map((u) => (
              <UserRow
                key={u.id}
                user={u}
                right={
                  <form action={unmuteForm}>
                    <input type="hidden" name="userId" value={u.id} />
                    <button className="btn-ghost !px-3 !py-1.5 text-xs">解除</button>
                  </form>
                }
              />
            ))}
          </ul>
        )}
      </section>

      <section className={section}>
        <h2 className={h2}>ブロック中のアカウント</h2>
        {blockedUsers.length === 0 ? (
          <p className="p-4 text-sm text-muted">ブロック中のアカウントはありません。</p>
        ) : (
          <ul className="divide-y divide-line">
            {blockedUsers.map((u) => (
              <UserRow
                key={u.id}
                user={u}
                right={
                  <form action={unblockForm}>
                    <input type="hidden" name="userId" value={u.id} />
                    <button className="btn-ghost !px-3 !py-1.5 text-xs">解除</button>
                  </form>
                }
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
