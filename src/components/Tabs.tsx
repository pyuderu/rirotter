import Link from "next/link";

/** URL ベースのタブ（サーバーコンポーネント。JS不要） */
export default function Tabs({
  tabs,
  current,
}: {
  tabs: { key: string; label: string; href: string }[];
  current: string;
}) {
  return (
    <div className="card flex overflow-x-auto p-1" role="tablist">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          role="tab"
          aria-selected={t.key === current}
          className={`flex-1 whitespace-nowrap rounded-xl px-4 py-2 text-center text-sm font-bold transition ${
            t.key === current ? "bg-accent-50 text-accent-600" : "text-muted hover:bg-hover"
          }`}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}
