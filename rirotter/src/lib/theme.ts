export const MODE_COOKIE = "rt_mode";
export const ACCENT_COOKIE = "rt_accent";
export type Mode = "light" | "dark" | "system";
export type Accent = "red" | "aqua";

export const parseMode = (v?: string): Mode =>
  v === "dark" || v === "light" || v === "system" ? v : "system";
export const parseAccent = (v?: string): Accent => (v === "aqua" ? "aqua" : "red");
