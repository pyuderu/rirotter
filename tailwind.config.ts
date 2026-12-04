import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // テーマカラー: 赤 (brand) と 水色 (sky)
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
        ink: "#16202a",
      },
      fontFamily: {
        sans: ["var(--font-noto)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
