# Rirotter（Phase 1 + Phase 2）

赤と水色のシンプルな日本語 SNS。Next.js (App Router) + TypeScript + Tailwind CSS + Supabase。

## 実装済み (Phase 1)

- Google ログイン / ログアウト
- 初回ユーザー登録・`@username` 設定（小文字英数字と `_`、3〜15文字、重複禁止）
- テキスト投稿（280文字）・タイムライン（新しい順、「もっと見る」で続き）
- 自分の投稿の削除
- 管理者による全投稿の削除
- 管理者によるユーザーの BAN / 解除（BAN中は閲覧・投稿不可、投稿も非表示）


## Phase 2 で追加した機能

- 投稿: いいね / リポスト / 引用 / 返信 / ブックマーク / 画像4枚まで / 編集と編集履歴
- プロフィール: アイコン・ヘッダー・所在地・自己紹介・投稿数・フォロー/フォロワー・画像一覧・いいね一覧（本人のみ）
- TL: 全体 / フォロー中
- 通知: いいね・返信・引用・リポスト・フォロー、未読バッジ・既読化
- 検索: ユーザー / 投稿、`from:@username`、`min_faves:N`（+ UI のいいね数絞り込み）、24時間トレンド（#タグ）
- 管理: ブロック・ミュート・ミュートワード・アカウント削除
- 設定: ライト/ダーク/端末に合わせる、赤/水色テーマ（Cookie 保存）
- 規約: 利用規約・プライバシーポリシー・お問い合わせ（babybabyballoon@gmail.com）

### 適用手順（既存データは消えません）

1. SQL Editor で `supabase/migrations/0002_phase2.sql` を **1回だけ** 丸ごと実行（0001 の後）
2. Storage に `media` バケット（公開）が作成されていることを確認
3. 環境変数は Phase 1 と同じ（追加なし）。`npm install && npm run dev`

### Phase 2 のセキュリティ設計

| 項目 | 内容 |
| --- | --- |
| 管理者 | 変更なし。`is_admin()`（Google認証済みメール = mizu1null@gmail.com）を DB 側で判定 |
| 投稿作成 | `posts` への直接 INSERT は廃止。`create_post()`（SECURITY DEFINER）が BAN・ブロック・画像の所有権/実在・レート制限を検証 |
| 編集 | `edit_post()` が本人のみ許可し、旧本文を `post_edits` に保存。`posts` に UPDATE 権限は無い |
| ブックマーク / いいね | RLS で本人のみ読み書き可（管理者も他人のブックマークは読めない）。いいね数は `posts.like_count` で公開 |
| ブロック | `posts` の SELECT ポリシーで双方向に非表示（画像・返信・検索・TL すべてに効く）。フォローも自動解除 |
| ミュート / ミュートワード | TL・検索・通知の SQL 関数で除外（プロフィール直接表示は除外しない） |
| 通知 | 生成はトリガーのみ。クライアントは自分宛の SELECT と `read_at` 更新だけ可 |
| 画像 | Storage の RLS で「自分のフォルダ(`<uid>/`)のみ」書き込み可、上書き不可、5MB・画像MIMEのみ |
| アカウント削除 | `delete_my_account()` が自分の `auth.users` のみ削除（cascade）。service_role 不使用 |

## 既知の制限

- 画像のリサイズ/圧縮は未実装（5MB 以下を原寸で保存）。投稿の画像は編集不可。
- 投稿・アカウント削除で管理者が他人の投稿を消した場合、画像ファイルが Storage に残ることがある。
- 検索は部分一致（`position`）で、大規模データ向けの全文検索/インデックスは未実装。
- TL は投稿とリポストを SQL で合成しており、数十万件規模では最適化が必要。
- リアルタイム更新（通知の自動反映など）は無く、ページ遷移/再読込で更新される。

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
