// クライアント/サーバー両方で使える画像関連の定数・ヘルパー。

export const MEDIA_BUCKET = "media";
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // バケット側 file_size_limit と同じ
export const MAX_POST_IMAGES = 4;
export const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

const base = () => (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");

/** ストレージ内パス → 公開URL */
export function mediaUrl(path: string) {
  return `${base()}/storage/v1/object/public/${MEDIA_BUCKET}/${path}`;
}

/** そのユーザーのフォルダ配下の公開URLか（プロフィール画像URLの検証用） */
export function isOwnMediaUrl(url: string, userId: string) {
  return url.startsWith(`${base()}/storage/v1/object/public/${MEDIA_BUCKET}/${userId}/`);
}

export function validateImageFile(file: File): string | null {
  if (!IMAGE_TYPES[file.type]) return "JPEG / PNG / WebP / GIF の画像を選択してください。";
  if (file.size > MAX_IMAGE_BYTES) return "画像は1枚5MB以下にしてください。";
  return null;
}
