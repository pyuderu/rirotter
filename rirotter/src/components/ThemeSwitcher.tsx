"use client";

import { useState } from "react";
import { ACCENT_COOKIE, MODE_COOKIE, type Accent, type Mode } from "@/lib/theme";

function setCookie(name: string, value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
}

export default function ThemeSwitcher({
  initialMode,
  initialAccent,
}: {
  initialMode: Mode;
  initialAccent: Accent;
}) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [accent, setAccent] = useState<Accent>(initialAccent);

  function applyMode(m: Mode) {
    setMode(m);
    setCookie(MODE_COOKIE, m);
    const dark = m === "dark" || (m === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.dataset.theme = m;
    document.documentElement.dataset.mode = dark ? "dark" : "light";
  }
  function applyAccent(a: Accent) {
    setAccent(a);
    setCookie(ACCENT_COOKIE, a);
    document.documentElement.dataset.accent = a;
  }

  const seg = (active: boolean) =>
    `flex-1 rounded-full px-3 py-2 text-sm font-bold transition ${
      active ? "bg-accent-500 text-white" : "text-muted hover:bg-hover"
    }`;

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-sm font-bold">表示モード</p>
        <div className="flex gap-1 rounded-full border border-line bg-sunken p-1" role="radiogroup" aria-label="表示モード">
          {(
            [
              ["light", "ライト"],
              ["dark", "ダーク"],
              ["system", "端末に合わせる"],
            ] as [Mode, string][]
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={mode === v}
              onClick={() => applyMode(v)}
              className={seg(mode === v)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm font-bold">テーマカラー</p>
        <div className="flex gap-3" role="radiogroup" aria-label="テーマカラー">
          {(
            [
              ["red", "赤", "#e5383b"],
              ["aqua", "水色", "#1ea7e1"],
            ] as [Accent, string, string][]
          ).map(([v, label, color]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={accent === v}
              onClick={() => applyAccent(v)}
              className={`flex flex-1 items-center gap-3 rounded-xl border-2 px-4 py-3 text-sm font-bold transition ${
                accent === v ? "border-accent-500 bg-accent-50" : "border-line hover:bg-hover"
              }`}
            >
              <span className="h-5 w-5 rounded-full" style={{ background: color }} />
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
