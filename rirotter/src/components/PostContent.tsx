import Link from "next/link";
import { tokenize } from "@/lib/text";

/** 本文表示。#タグ→検索、@名前→プロフィール、http(s) URL→外部リンク。React が自動でエスケープする。 */
export default function PostContent({ text }: { text: string }) {
  const tokens = tokenize(text);
  const link = "text-second-600 hover:underline";
  return (
    <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">
      {tokens.map((t, i) => {
        if (t.type === "tag")
          return (
            <Link key={i} href={`/search?q=${encodeURIComponent(t.value)}`} className={link}>
              {t.value}
            </Link>
          );
        if (t.type === "mention")
          return (
            <Link key={i} href={`/u/${t.value.slice(1).toLowerCase()}`} className={link}>
              {t.value}
            </Link>
          );
        if (t.type === "url")
          return (
            <a key={i} href={t.value} target="_blank" rel="noopener noreferrer nofollow ugc" className={`${link} break-all`}>
              {t.value}
            </a>
          );
        return <span key={i}>{t.value}</span>;
      })}
    </p>
  );
}
