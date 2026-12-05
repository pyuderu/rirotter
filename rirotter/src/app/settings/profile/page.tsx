import Link from "next/link";
import { requireActiveUser } from "@/lib/auth";
import ProfileForm from "@/components/ProfileForm";

export const metadata = { title: "プロフィールを編集" };

export default async function ProfileSettingsPage() {
  const { user, profile } = await requireActiveUser();
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-extrabold">プロフィールを編集</h1>
        <Link href={`/u/${profile.username}`} className="btn-ghost !px-3 !py-1.5 text-xs">プロフィールを見る</Link>
      </div>
      <ProfileForm
        userId={user.id}
        initial={{
          display_name: profile.display_name,
          bio: profile.bio,
          location: profile.location,
          avatar_url: profile.avatar_url,
          header_url: profile.header_url,
        }}
      />
      <p className="text-xs text-faint">ユーザー名（@{profile.username}）は変更できません。画像は JPEG / PNG / WebP / GIF、5MBまで。</p>
    </div>
  );
}
