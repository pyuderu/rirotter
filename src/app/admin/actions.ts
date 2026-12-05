"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** BAN / BAN解除。管理者判定は requireAdmin と DB 関数 admin_set_ban の二重で行う。 */
export async function setBan(formData: FormData) {
  await requireAdmin();

  const target = String(formData.get("userId") ?? "");
  const banned = formData.get("banned") === "true";
  if (!/^[0-9a-f-]{36}$/i.test(target)) return;

  const supabase = await createClient();
  await supabase.rpc("admin_set_ban", { target, banned });

  revalidatePath("/admin");
  revalidatePath("/");
}
