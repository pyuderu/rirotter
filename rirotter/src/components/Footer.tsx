import Link from "next/link";

export default function Footer() {
  return (
    <footer className="mx-auto w-full max-w-2xl px-4 pb-24 text-center text-xs text-faint md:pb-10">
      <nav className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1" aria-label="規約">
        <Link href="/terms" className="hover:underline">利用規約</Link>
        <Link href="/privacy" className="hover:underline">プライバシーポリシー</Link>
        <Link href="/contact" className="hover:underline">お問い合わせ</Link>
      </nav>
      <p className="mt-2">© Rirotter</p>
    </footer>
  );
}
