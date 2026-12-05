import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Noto_Sans_JP } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { ACCENT_COOKIE, MODE_COOKIE, parseAccent, parseMode } from "@/lib/theme";

const noto = Noto_Sans_JP({
  subsets: ["latin"],
  weight: ["400", "500", "700", "800"],
  variable: "--font-noto",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Rirotter", template: "%s | Rirotter" },
  description: "Rirotter - シンプルなひとこと SNS",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#e5383b",
};

// 「端末に合わせる」のときだけ、描画前に prefers-color-scheme を data-mode へ反映（ちらつき防止）
const SYSTEM_MODE_SCRIPT = `(function(){try{var d=document.documentElement;if(d.dataset.theme==='system'){d.dataset.mode=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}}catch(e){}})();`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const store = await cookies();
  const theme = parseMode(store.get(MODE_COOKIE)?.value);
  const accent = parseAccent(store.get(ACCENT_COOKIE)?.value);

  return (
    <html
      lang="ja"
      className={noto.variable}
      data-theme={theme}
      data-mode={theme === "dark" ? "dark" : "light"}
      data-accent={accent}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: SYSTEM_MODE_SCRIPT }} />
      </head>
      <body className="font-sans">
        <Header />
        <main className="mx-auto w-full max-w-2xl px-4 pb-8 pt-6">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
