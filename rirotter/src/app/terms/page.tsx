export const metadata = { title: "利用規約" };

export default function TermsPage() {
  const h2 = "mt-6 text-base font-extrabold";
  return (
    <article className="card space-y-2 p-5 text-sm leading-relaxed">
      <h1 className="text-xl font-extrabold">利用規約</h1>
      <p className="text-xs text-muted">最終更新日: 2026年12月4日</p>
      <p>
        この利用規約（以下「本規約」）は、Rirotter（以下「本サービス」）の利用条件を定めるものです。
        本サービスを利用した時点で、本規約に同意したものとみなします。
      </p>

      <h2 className={h2}>第1条（アカウント）</h2>
      <ol className="list-decimal space-y-1 pl-5">
        <li>本サービスは Google アカウントでログインして利用します。</li>
        <li>ユーザー名は先着順で、登録後に変更できません。</li>
        <li>アカウントの管理は利用者自身の責任で行ってください。</li>
      </ol>

      <h2 className={h2}>第2条（投稿内容）</h2>
      <ol className="list-decimal space-y-1 pl-5">
        <li>投稿・画像・プロフィール等の内容の責任は、投稿した利用者にあります。</li>
        <li>投稿は他の利用者に公開されます。編集した場合、編集前の内容は編集履歴として閲覧できます。</li>
        <li>利用者は、自分が投稿する内容について必要な権利を有していることを保証します。</li>
      </ol>

      <h2 className={h2}>第3条（禁止事項）</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>法令または公序良俗に反する行為</li>
        <li>他者への誹謗中傷、差別、脅迫、嫌がらせ、つきまとい行為</li>
        <li>他者の個人情報・プライバシー・著作権その他の権利を侵害する行為</li>
        <li>性的・暴力的に過度な内容、児童を性的に描写する内容の投稿</li>
        <li>スパム、無差別な宣伝、なりすまし、虚偽の情報の流布</li>
        <li>不正アクセス、サービスの運営を妨げる行為、その他運営者が不適切と判断する行為</li>
      </ul>

      <h2 className={h2}>第4条（投稿の削除・利用停止）</h2>
      <p>
        運営者は、本規約に違反する、またはそのおそれがあると判断した場合、事前の通知なく投稿の削除、
        アカウントの利用停止を行うことがあります。
      </p>

      <h2 className={h2}>第5条（ブロック・ミュート）</h2>
      <p>
        利用者は、他の利用者をブロック・ミュートし、ミュートワードを設定できます。
        ブロックした場合、お互いの投稿は表示されず、フォロー関係は解除されます。
      </p>

      <h2 className={h2}>第6条（アカウントの削除）</h2>
      <p>
        利用者は設定画面からいつでもアカウントを削除できます。削除すると、投稿・画像・いいね・フォロー等の
        関連データは削除され、復元できません。
      </p>

      <h2 className={h2}>第7条（免責）</h2>
      <ol className="list-decimal space-y-1 pl-5">
        <li>本サービスは現状有姿で提供され、特定の目的への適合性、継続性、無停止を保証しません。</li>
        <li>利用者間のトラブルについて、運営者は責任を負いません。</li>
        <li>運営者は、予告なくサービスの内容を変更し、または提供を終了することがあります。</li>
      </ol>

      <h2 className={h2}>第8条（規約の変更）</h2>
      <p>運営者は、必要に応じて本規約を変更できます。変更後に本サービスを利用した場合、変更後の規約に同意したものとみなします。</p>

      <h2 className={h2}>第9条（お問い合わせ）</h2>
      <p>
        本サービスに関するお問い合わせは、
        <a className="text-second-600 underline" href="mailto:babybabyballoon@gmail.com">babybabyballoon@gmail.com</a>
        までご連絡ください。
      </p>
    </article>
  );
}
