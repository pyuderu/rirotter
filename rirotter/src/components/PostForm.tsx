"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createPost, type FormState } from "@/app/actions";
import { uploadImage } from "@/lib/upload";
import { MAX_POST_IMAGES, validateImageFile } from "@/lib/media";
import { MAX_POST_LENGTH, charLength } from "@/lib/text";
import { ImageIcon, XIcon } from "./icons";

type Picked = { file: File; preview: string };

export default function PostForm({
  userId,
  replyTo,
  quoteOf,
  placeholder = "いまどうしてる？",
  submitLabel = "投稿する",
  goToPostOnSuccess = false,
  rows = 3,
}: {
  userId: string;
  replyTo?: string;
  quoteOf?: string;
  placeholder?: string;
  submitLabel?: string;
  goToPostOnSuccess?: boolean;
  rows?: number;
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<Picked[]>([]);
  const [pickError, setPickError] = useState("");
  const pickedRef = useRef<Picked[]>([]);
  pickedRef.current = picked;
  const textRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // 画像はブラウザから直接 Storage（自分のフォルダ）へ。サーバーアクションには「パス」だけ渡す。
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    let paths: string[] = [];
    try {
      const uploaded = await Promise.all(pickedRef.current.map((p) => uploadImage(userId, p.file)));
      paths = uploaded.map((u) => u.path);
    } catch (e) {
      return { error: e instanceof Error ? e.message : "画像をアップロードできませんでした。" };
    }
    fd.set("media", JSON.stringify(paths));
    return createPost(prev, fd);
  }, {});

  useEffect(() => {
    if (!state.ok) return;
    setText("");
    pickedRef.current.forEach((p) => URL.revokeObjectURL(p.preview));
    setPicked([]);
    if (goToPostOnSuccess && state.id) router.push(`/post/${state.id}`);
    else textRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    setPickError("");
    const next = [...picked];
    for (const file of files) {
      if (next.length >= MAX_POST_IMAGES) {
        setPickError(`画像は${MAX_POST_IMAGES}枚までです。`);
        break;
      }
      const err = validateImageFile(file);
      if (err) {
        setPickError(err);
        continue;
      }
      next.push({ file, preview: URL.createObjectURL(file) });
    }
    setPicked(next);
  }

  function removeAt(i: number) {
    URL.revokeObjectURL(picked[i].preview);
    setPicked(picked.filter((_, j) => j !== i));
  }

  const count = charLength(text);
  const over = count > MAX_POST_LENGTH;
  const empty = count === 0 && picked.length === 0;

  return (
    <form action={action} className="card p-4">
      {replyTo && <input type="hidden" name="replyTo" value={replyTo} />}
      {quoteOf && <input type="hidden" name="quoteOf" value={quoteOf} />}
      <textarea
        ref={textRef}
        name="content"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={rows}
        placeholder={placeholder}
        className="input resize-none"
        aria-label="投稿内容"
      />

      {picked.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {picked.map((p, i) => (
            <div key={p.preview} className="relative overflow-hidden rounded-xl border border-line">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.preview} alt="選択した画像" className="aspect-square w-full object-cover" />
              <button
                type="button"
                onClick={() => removeAt(i)}
                className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
                aria-label="画像を外す"
              >
                <XIcon size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple
            className="hidden"
            onChange={onPick}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={picked.length >= MAX_POST_IMAGES}
            className="inline-flex items-center gap-1.5 rounded-full px-2 py-1.5 text-sm font-bold text-accent-600 hover:bg-accent-50 disabled:opacity-40"
            aria-label="画像を追加"
          >
            <ImageIcon />
            <span className="text-xs tabular-nums">
              {picked.length}/{MAX_POST_IMAGES}
            </span>
          </button>
          <span className={`text-xs tabular-nums ${over ? "font-bold text-danger" : "text-faint"}`}>
            {count} / {MAX_POST_LENGTH}
          </span>
        </div>
        <button className="btn-primary" disabled={pending || over || empty}>
          {pending ? "送信中…" : submitLabel}
        </button>
      </div>

      {(pickError || state.error) && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {pickError || state.error}
        </p>
      )}
    </form>
  );
}
