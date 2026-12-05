import { createBrowserSupabase } from "@/lib/supabase/client";
import { IMAGE_TYPES, MEDIA_BUCKET, mediaUrl, validateImageFile } from "@/lib/media";

/** 画像を自分のフォルダ(<userId>/<uuid>.<ext>)へアップロードし、パスと公開URLを返す。 */
export async function uploadImage(userId: string, file: File) {
  const invalid = validateImageFile(file);
  if (invalid) throw new Error(invalid);

  const supabase = createBrowserSupabase();
  const path = `${userId}/${crypto.randomUUID()}.${IMAGE_TYPES[file.type]}`;
  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, file, {
    contentType: file.type,
    upsert: false,
    cacheControl: "31536000",
  });
  if (error) throw new Error("画像をアップロードできませんでした。");
  return { path, url: mediaUrl(path) };
}
