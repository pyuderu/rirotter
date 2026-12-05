// クライアント/サーバー両方で使える純粋関数のみ。

export type Token = { type: "text" | "tag" | "mention" | "url"; value: string };

// #タグ（空白/行頭の直後。記号・空白を含まない最大50文字）、@mention、URL
const TOKEN_RE =
  /(https?:\/\/[^\s<>"']+)|((?<=^|\s)#[^\s#\p{P}\p{S}]{1,50})|((?<=^|\s)@[A-Za-z0-9_]{3,15}(?![A-Za-z0-9_]))/gu;

const URL_TRAIL = /[.,!?)\]}、。！？」』）]+$/;

export function tokenize(text: string): Token[] {
  const out: Token[] = [];
  let last = 0;
  for (const m of text.matchAll(TOKEN_RE)) {
    const idx = m.index ?? 0;
    let value = m[0];
    let type: Token["type"] = m[1] ? "url" : m[2] ? "tag" : "mention";
    let end = idx + value.length;
    if (type === "url") {
      const trimmed = value.replace(URL_TRAIL, "");
      end = idx + trimmed.length;
      value = trimmed;
    }
    if (idx > last) out.push({ type: "text", value: text.slice(last, idx) });
    out.push({ type, value });
    last = end;
  }
  if (last < text.length) out.push({ type: "text", value: text.slice(last) });
  return out;
}

export type ParsedSearch = {
  terms: string[];
  from: string | null;
  minLikes: number;
};

/**
 * 検索クエリの解析。
 *  from:@username   … その人の投稿だけ
 *  min_faves:N / min_likes:N … いいね N 以上
 *  それ以外の語は AND 条件の部分一致
 */
export function parseSearchQuery(raw: string): ParsedSearch {
  let from: string | null = null;
  let minLikes = 0;
  const terms: string[] = [];
  for (const tok of raw.trim().split(/\s+/)) {
    if (!tok) continue;
    const f = tok.match(/^from:@?([A-Za-z0-9_]{1,15})$/i);
    if (f) {
      from = f[1].toLowerCase();
      continue;
    }
    const l = tok.match(/^(?:min_faves|min_likes):(\d{1,7})$/i);
    if (l) {
      minLikes = Number(l[1]);
      continue;
    }
    if (terms.length < 8) terms.push(tok.slice(0, 50));
  }
  return { terms, from, minLikes };
}

export const MAX_POST_LENGTH = 280;
export const charLength = (s: string) => [...s].length;
