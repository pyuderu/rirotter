# Rirotter（Phase 1）

赤と水色のシンプルな日本語 SNS。Next.js (App Router) + TypeScript + Tailwind CSS + Supabase。

## 実装済み (Phase 1)

- Google ログイン / ログアウト
- 初回ユーザー登録・`@username` 設定（小文字英数字と `_`、3〜15文字、重複禁止）
- テキスト投稿（280文字）・タイムライン（新しい順、「もっと見る」で続き）
- 自分の投稿の削除
- 管理者による全投稿の削除
- 管理者によるユーザーの BAN / 解除（BAN中は閲覧・投稿不可、投稿も非表示）

## セットアップ

### 1. Supabase

1. プロジェクトを作成
2. **SQL Editor** で `supabase/migrations/0001_phase1.sql` を丸ごと実行
3. **Authentication > Providers > Google** を有効化（Google Cloud Console で OAuth クライアントを作成し、
   Supabase に表示される Callback URL を「承認済みのリダイレクト URI」に登録）
4. **Authentication > URL Configuration**
   - Site URL: 本番 URL
   - Redirect URLs: `http://localhost:3000/auth/callback` と `https://<本番ドメイン>/auth/callback`
5. **Authentication > Providers > Email を無効化**（Google 以外でのサインアップを禁止。管理者なりすまし対策）

### 2. ローカル起動

```bash
npm install
cp .env.example .env.local   # URL と anon key を設定
npm run dev
```

### 3. Vercel

リポジトリを Vercel に接続し、環境変数 `NEXT_PUBLIC_SUPABASE_URL` /
`NEXT_PUBLIC_SUPABASE_ANON_KEY` / `NEXT_PUBLIC_SITE_URL` を設定するだけでデプロイできます。

## 管理者・セキュリティ設計

| 項目 | 内容 |
| --- | --- |
| 管理者の決定 | DB 関数 `is_admin()` が、ログイン中ユーザーの **Google 認証済みメール = `mizu1null@gmail.com`** かを `auth.users` / `auth.identities` から判定。 |
| 昇格経路 | `role` / `is_admin` のような書き換え可能な列は存在しない。最初の登録者が管理者になる仕組みも無い。 |
| サーバー側検証 | 管理ページ・BAN は `requireAdmin()`（DB の `is_admin()` を呼ぶ）＋ DB 側 `admin_set_ban()` で二重に検証。UI の表示可否はあくまで見た目だけ。 |
| RLS | `profiles` は SELECT のみ。`posts` は INSERT（本人・有効ユーザー）、DELETE（本人 or 管理者）、SELECT（BAN ユーザーの投稿は非表示）。UPDATE は不可。 |
| 列権限 | `posts` は `user_id, content` だけ INSERT 可。`username` 設定と BAN は `SECURITY DEFINER` 関数のみ。 |
| 秘密鍵 | `service_role` キーは一切使用しない。anon key のみ（公開前提・権限は RLS）。`.env*` は `.gitignore` 済み。 |
| セッション | middleware で `getUser()` により Auth サーバーでトークン検証。 |

管理者メールを変えるときは `0001_phase1.sql` の `is_admin_user` 内の文字列を差し替えてください。

## 将来拡張のための設計

- `posts` は `id (uuid)` / `user_id` / `created_at` 中心。返信 (`reply_to_id`)、画像 (`post_media`)、
  いいね (`likes`)、フォロー (`follows`)、通知 (`notifications`) は別テーブル／列追加で
  既存データを壊さず追加できる。
- 権限は DB 関数（`is_admin`, `is_active_user`）に集約。新テーブルの RLS でも再利用できる。
- 認証ゲートは `requireActiveUser()` / `requireAdmin()` に集約。
- マイグレーションは連番 (`0002_...sql`) で追加していく。

## ディレクトリ

```
src/app/            ページ・Server Actions（actions.ts, admin/actions.ts）
src/components/     Header, PostForm, PostCard, Avatar
src/lib/auth.ts     セッション・管理者検証
src/lib/supabase/   サーバー用 Supabase クライアント
src/middleware.ts   セッション更新・未ログインの遮断
supabase/migrations スキーマ・RLS・関数
```
