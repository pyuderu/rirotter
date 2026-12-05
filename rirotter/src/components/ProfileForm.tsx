"use client";

import { useActionState, useRef, useState } from "react";
import { updateProfile } from "@/app/settings/actions";
import type { FormState } from "@/app/actions";
import { uploadImage } from "@/lib/upload";
import { validateImageFile } from "@/lib/media";
import Avatar from "./Avatar";

type Initial = {
  display_name: string;
  bio: string;
  location: string;
  avatar_url: string | null;
  header_url: string | null;
};

export default function ProfileForm({ userId, initial }: { userId: string; initial: Initial }) {
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [headerFile, setHeaderFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(initial.avatar_url);
  const [headerPreview, setHeaderPreview] = useState<string | null>(initial.header_url);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [removeHeader, setRemoveHeader] = useState(false);
  const [bio, setBio] = useState(initial.bio);
  const [name, setName] = useState(initial.display_name);
  const [fileError, setFileError] = useState("");
  const avatarInput = useRef<HTMLInputElement>(null);
  const headerInput = useRef<HTMLInputElement>(null);
  const filesRef = useRef({ avatarFile, headerFile });
  filesRef.current = { avatarFile, headerFile };

  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    try {
      const { avatarFile: a, headerFile: h } = filesRef.current;
      if (a) fd.set("avatar_url", (await uploadImage(userId, a)).url);
      if (h) fd.set("header_url", (await uploadImage(userId, h)).url);
    } catch (e) {
      return { error: e instanceof Error ? e.message : "画像をアップロードできませんでした。" };
    }
    return updateProfile(prev, fd);
  }, {});

  function pick(kind: "avatar" | "header", file: File | undefined) {
    if (!file) return;
    const err = validateImageFile(file);
    setFileError(err ?? "");
    if (err) return;
    const url = URL.createObjectURL(file);
    if (kind === "avatar") {
      setAvatarFile(file);
      setAvatarPreview(url);
      setRemoveAvatar(false);
    } else {
      setHeaderFile(file);
      setHeaderPreview(url);
      setRemoveHeader(false);
    }
  }

  return (
    <form action={action} className="card overflow-hidden">
      {removeAvatar && <input type="hidden" name="remove_avatar" value="1" />}
      {removeHeader && <input type="hidden" name="remove_header" value="1" />}

      <div className="relative">
        <div className="aspect-[3/1] w-full bg-gradient-to-r from-accent-400 to-second-500">
          {headerPreview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={headerPreview} alt="" className="h-full w-full object-cover" />
          )}
        </div>
        <div className="absolute right-3 top-3 flex gap-2">
          <button type="button" className="rounded-full bg-black/60 px-3 py-1.5 text-xs font-bold text-white" onClick={() => headerInput.current?.click()}>
            ヘッダーを変更
          </button>
          {headerPreview && (
            <button
              type="button"
              className="rounded-full bg-black/60 px-3 py-1.5 text-xs font-bold text-white"
              onClick={() => {
                setHeaderPreview(null);
                setHeaderFile(null);
                setRemoveHeader(true);
              }}
            >
              削除
            </button>
          )}
        </div>
        <input ref={headerInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(e) => { pick("header", e.target.files?.[0]); e.target.value = ""; }} />
      </div>

      <div className="space-y-4 p-4">
        <div className="-mt-12 flex items-end gap-3">
          <div className="rounded-full border-4 border-surface">
            {avatarPreview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarPreview} alt="" referrerPolicy="no-referrer" className="h-20 w-20 rounded-full bg-line object-cover" />
            ) : (
              <Avatar url={null} name={name || "?"} size={80} />
            )}
          </div>
          <div className="flex gap-2 pb-1">
            <button type="button" className="btn-ghost !px-3 !py-1.5 text-xs" onClick={() => avatarInput.current?.click()}>
              アイコンを変更
            </button>
            {avatarPreview && (
              <button
                type="button"
                className="btn-ghost !px-3 !py-1.5 text-xs"
                onClick={() => {
                  setAvatarPreview(null);
                  setAvatarFile(null);
                  setRemoveAvatar(true);
                }}
              >
                削除
              </button>
            )}
          </div>
          <input ref={avatarInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(e) => { pick("avatar", e.target.files?.[0]); e.target.value = ""; }} />
        </div>

        <div>
          <label htmlFor="display_name" className="mb-1 block text-sm font-bold">表示名</label>
          <input id="display_name" name="display_name" required maxLength={50} value={name} onChange={(e) => setName(e.target.value)} className="input" />
        </div>
        <div>
          <label htmlFor="bio" className="mb-1 block text-sm font-bold">自己紹介</label>
          <textarea id="bio" name="bio" rows={4} maxLength={160} value={bio} onChange={(e) => setBio(e.target.value)} className="input resize-none" />
          <p className="mt-1 text-right text-xs tabular-nums text-faint">{[...bio].length} / 160</p>
        </div>
        <div>
          <label htmlFor="location" className="mb-1 block text-sm font-bold">所在地</label>
          <input id="location" name="location" maxLength={30} defaultValue={initial.location} className="input" placeholder="例: 兵庫県" />
        </div>

        {(fileError || state.error) && <p role="alert" className="text-sm text-danger">{fileError || state.error}</p>}
        {state.ok && !pending && <p role="status" className="text-sm text-second-600">保存しました。</p>}

        <div className="flex justify-end">
          <button className="btn-primary" disabled={pending}>{pending ? "保存中…" : "保存する"}</button>
        </div>
      </div>
    </form>
  );
}
