export const metadata = { title: "お問い合わせ" };

const EMAIL = "babybabyballoon@gmail.com";

export default function ContactPage() {
  return (
    <article className="card space-y-3 p-5 text-sm leading-relaxed">
      <h1 className="text-xl font-extrabold">お問い合わせ</h1>
      <p>
        Rirotter に関するご質問、不具合のご報告、違反投稿・アカウントの通報、個人情報に関するご請求は、
        下記のメールアドレスまでご連絡ください。
      </p>
      <p className="rounded-xl border border-line bg-sunken p-4 text-center text-base font-bold">
        <a className="text-second-600 underline" href={`mailto:${EMAIL}`}>{EMAIL}</a>
      </p>
      <p className="text-xs text-muted">
        通報の際は、対象の投稿のURLまたは @ユーザー名をお知らせください。内容によっては、返信までお時間をいただく場合があります。
      </p>
    </article>
  );
}
