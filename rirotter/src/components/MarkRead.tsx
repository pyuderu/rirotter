"use client";

import { useEffect } from "react";
import { markNotificationsRead } from "@/app/interactions";

/** 通知ページを開いたら既読にする（未読表示は描画後に消える） */
export default function MarkRead() {
  useEffect(() => {
    markNotificationsRead();
  }, []);
  return null;
}
