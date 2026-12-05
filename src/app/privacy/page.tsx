export const metadata = { title: "プライバシーポリシー" };

export default function PrivacyPage() {
  const h2 = "mt-6 text-base font-extrabold";
  return (
    <article className="card space-y-2 p-5 text-sm leading-relaxed">
      <h1 className="text-xl font-extrabold">プライバシーポリシー</h1>
      <p className="text-xs text-muted">最終更新日: 2026年12月4日</p>
      <p>Rirotter（以下「本サービス」）は、利用者の情報を以下の方針で取り扱います。</p>

      <h2 className={h2}>1. 取得する情報</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>Google ログインを通じて提供される情報（メールアドレス、氏名、プロフィール画像）</li>
        <li>利用者が入力・投稿する情報（ユーザー名、表示名、自己紹介、所在地、投稿、画像、返信、引用）</li>
        <li>利用者の操作に関する情報（いいね、リポスト、ブックマーク、フォロー、ブロック、ミュート、ミュートワード、通知の既読状態）</li>
        <li>表示設定（ライト/ダーク、テーマカラー）。これらはブラウザの Cookie に保存されます。</li>
        <li>ログイン状態を維持するための Cookie（認証セッション）</li>
      </ul>

      <h2 className={h2}>2. 利用目的</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>本人確認・ログイン状態の維持</li>
        <li>投稿の表示、フォロー、通知、検索などサービス機能の提供</li>
        <li>不正利用の防止、規約違反への対応、問い合わせへの対応</li>
        <li>サービスの改善・不具合の調査</li>
      </ul>

      <h2 className={h2}>3. 公開される情報・公開されない情報</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>ユーザー名、表示名、アイコン、ヘッダー、自己紹介、所在地、投稿、画像、フォロー・フォロワー関係は、ログイン済みの他の利用者に表示されます。</li>
        <li>メールアドレスは他の利用者には表示されません。</li>
        <li>ブックマーク、いいね一覧、ミュート・ブロックの設定は、本人のみが閲覧できます（件数のみ投稿に表示されます）。</li>
      </ul>

      <h2 className={h2}>4. 第三者提供・委託</h2>
      <p>
        法令に基づく場合を除き、本人の同意なく個人情報を第三者に提供しません。
        本サービスは、認証・データベース・画像保管に Supabase、ホスティングに Vercel（またはこれに準ずる事業者）、
        ログインに Google のサービスを利用しており、これらの事業者に必要な範囲で情報の取扱いを委託します。
      </p>

      <h2 className={h2}>5. 管理者による閲覧</h2>
      <p>
        運営者（管理者）は、規約違反への対応のため、公開されている投稿・プロフィールを閲覧し、
        投稿の削除やアカウントの利用停止を行うことがあります。
      </p>

      <h2 className={h2}>6. 保存期間と削除</h2>
      <p>
        情報はアカウントが存在する間保存されます。利用者は設定画面の「アカウントの削除」から、
        アカウントと関連データ（投稿・画像・いいね・フォロー等）をいつでも削除できます。
        削除後、バックアップ等に一定期間残る場合があります。
      </p>

      <h2 className={h2}>7. Cookie</h2>
      <p>本サービスは、ログイン状態の維持と表示設定の保存のために Cookie を使用します。広告目的のトラッキングは行いません。</p>

      <h2 className={h2}>8. 開示・訂正・削除の請求</h2>
      <p>
        自己情報の開示・訂正・削除のご希望は、下記のお問い合わせ先までご連絡ください。
        プロフィールの編集とアカウントの削除は、設定画面から利用者自身で行えます。
      </p>

      <h2 className={h2}>9. 改定</h2>
      <p>本ポリシーは必要に応じて改定することがあります。重要な変更がある場合は、本サービス上でお知らせします。</p>

      <h2 className={h2}>10. お問い合わせ先</h2>
      <p>
        <a className="text-second-600 underline" href="mailto:babybabyballoon@gmail.com">babybabyballoon@gmail.com</a>
      </p>
    </article>
  );
}
