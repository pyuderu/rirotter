import type { Config } from "tailwindcss";

// CSS 変数 (globals.css) を参照するカラー。ライト/ダーク・赤/水色のテーマ切替に対応。
const v = (name: string) => `rgb(var(${name}) / <alpha-value>)`;

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // ロゴ用の固定色（テーマで変わらない）
        brand: {
          50: "#fff1f1",
          100: "#ffe0e1",
          400: "#f2606a",
          500: "#e5383b",
          600: "#c92a2d",
          700: "#a52023",
        },
        aqua: {
          50: "#effaff",
          100: "#d8f3ff",
          400: "#4cc3f0",
          500: "#1ea7e1",
          600: "#0e87bf",
        },
        // テーマで変わる色: accent = 主役色(赤 or 水色), second = もう一方
        accent: {
          50: v("--accent-50"),
          100: v("--accent-100"),
          400: v("--accent-400"),
          500: v("--accent-500"),
          600: v("--accent-600"),
          700: v("--accent-700"),
        },
        second: {
          50: v("--second-50"),
          100: v("--second-100"),
          500: v("--second-500"),
          600: v("--second-600"),
        },
        // ニュートラル（ライト/ダークで切替）
        base: v("--base"),
        surface: v("--surface"),
        sunken: v("--sunken"),
        line: v("--line"),
        hover: v("--hover"),
        ink: v("--ink"),
        muted: v("--muted"),
        faint: v("--faint"),
        danger: v("--danger"),
      },
      fontFamily: {
        sans: ["var(--font-noto)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
