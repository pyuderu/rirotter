import { mediaUrl } from "@/lib/media";

/** 1〜4枚の画像グリッド。タップで原寸を新しいタブで開く。 */
export default function MediaGrid({ media }: { media: { path: string }[] }) {
  if (!media || media.length === 0) return null;
  const n = media.length;
  const layout =
    n === 1 ? "grid-cols-1" : "grid-cols-2";
  return (
    <div className={`mt-2 grid gap-1 overflow-hidden rounded-xl border border-line ${layout}`}>
      {media.map((m, i) => (
        <a
          key={m.path}
          href={mediaUrl(m.path)}
          target="_blank"
          rel="noopener noreferrer"
          className={`block bg-sunken ${n === 3 && i === 0 ? "row-span-2" : ""}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={mediaUrl(m.path)}
            alt="添付画像"
            loading="lazy"
            className={`h-full w-full object-cover ${
              n === 1 ? "max-h-[420px]" : n === 3 && i === 0 ? "aspect-auto min-h-[200px]" : "aspect-[4/3]"
            }`}
          />
        </a>
      ))}
    </div>
  );
}
