"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export type SyncStatus = "connecting" | "live" | "error" | "off";

export interface SubscribeOptions {
  /** public.tasks / public.posts / public.inbox_logs ... */
  table: string;
  /** 只订阅自己的行，例如 `owner_id=eq.<uuid>` */
  filter?: string;
  /** 任意 INSERT / UPDATE / DELETE 到达时触发，通常就是「重新拉一次列表」 */
  onChange: () => void;
  onStatus?: (status: SyncStatus) => void;
}

/**
 * 订阅单表变更（Supabase Realtime / postgres_changes）。
 * 返回取消订阅函数，组件卸载时务必调用。
 */
export function subscribeTable({
  table,
  filter,
  onChange,
  onStatus,
}: SubscribeOptions): () => void {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    onStatus?.("off");
    return () => {};
  }

  onStatus?.("connecting");
  const channelName = `hub:${table}:${filter ?? "all"}:${Math.random().toString(36).slice(2, 8)}`;

  const channel: RealtimeChannel = supabase
    .channel(channelName)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table,
        ...(filter ? { filter } : {}),
      },
      () => {
        onChange();
      },
    )
    .subscribe((status) => {
      if (status === "SUBSCRIBED") onStatus?.("live");
      else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") onStatus?.("error");
      else if (status === "CLOSED") onStatus?.("off");
    });

  return () => {
    void supabase.removeChannel(channel);
  };
}

export const SYNC_LABEL: Record<SyncStatus, string> = {
  connecting: "连接中",
  live: "实时同步中",
  error: "同步中断",
  off: "未订阅",
};
