"use client";

import { useCallback, useEffect, useState } from "react";
import { Cloud, Copy, Inbox, Loader2, RefreshCw, Radio, ShieldCheck, Webhook } from "lucide-react";

import { useToast } from "@/components/providers/ToastProvider";
import { Modal } from "@/components/ui/Modal";
import { TASK_SOURCES, optionLabel } from "@/lib/constants";
import { listInboxLogs } from "@/lib/data/inbox";
import { SYNC_LABEL, type SyncStatus } from "@/lib/realtime";
import type { InboxLog } from "@/lib/types";
import { cn, formatDateTime } from "@/lib/utils";

const SYNC_TONE: Record<SyncStatus, string> = {
  live: "text-[var(--ok)]",
  connecting: "text-[var(--warn)]",
  error: "text-[var(--danger)]",
  off: "text-[var(--text-muted)]",
};

export function DataSourcesDialog({
  open,
  onClose,
  syncState,
  taskCount,
}: {
  open: boolean;
  onClose: () => void;
  syncState: SyncStatus;
  taskCount: number;
}) {
  const { toast } = useToast();
  const [logs, setLogs] = useState<InboxLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setLogs(await listInboxLogs(12));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "读取收集箱日志失败");
    } finally {
      setLoading(false);
    }
  }, []);

  // 打开弹窗时读取站点域名并拉取收集箱日志
  /* eslint-disable react-hooks/set-state-in-effect -- window.location 只在浏览器可读，没有可用的 SSR 初始值 */
  useEffect(() => {
    if (!open) return;
    setOrigin(window.location.origin);
    void load();
  }, [open, load]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const curl = `curl -X POST "${origin || "https://your-hub.vercel.app"}/api/ingest" \\
  -H "content-type: application/json" \\
  -H "x-ingest-secret: $INGEST_SECRET" \\
  -d '{"source":"feishu","text":"今晚22:00 提交周报"}'`;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="数据源与同步"
      description="所有数据都在 Supabase，多端通过 Realtime 推送刷新。"
      size="lg"
      footer={
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          关闭
        </button>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3">
            <p className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
              <Radio className="size-3" aria-hidden />
              Realtime 通道
            </p>
            <p className={cn("mt-1 text-sm font-medium", SYNC_TONE[syncState])}>{SYNC_LABEL[syncState]}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-muted)]">
              订阅 <code>tasks</code> 与 <code>posts</code> 两张表，改动会推送到所有在线设备。
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3">
            <p className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
              <Cloud className="size-3" aria-hidden />
              当前数据量
            </p>
            <p className="mt-1 text-sm font-medium">{taskCount} 条待办</p>
            <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-muted)]">
              写入走 Supabase Postgres，RLS 保证只有你能读写。
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-3">
          <p className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
            <Webhook className="size-3" aria-hidden />
            外部推送入口
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-xs">
            <ShieldCheck className="size-3.5 text-[var(--ok)]" aria-hidden />
            需要请求头 <code>x-ingest-secret</code>，值等于 <code>INGEST_SECRET</code>
          </p>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-[var(--surface)] px-2.5 py-2 text-[11px] leading-relaxed text-[var(--text-soft)]">
            {curl}
          </pre>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={async () => {
                await navigator.clipboard.writeText(curl).catch(() => {});
                toast("已复制 curl 示例");
              }}
            >
              <Copy className="size-3.5" aria-hidden />
              复制示例
            </button>
            <span className="text-[11px] leading-[1.9] text-[var(--text-muted)]">
              支持 source：feishu / email / qq / n8n
            </span>
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center gap-2">
            <Inbox className="size-3.5 text-[var(--text-muted)]" aria-hidden />
            <p className="text-xs font-medium">收集箱最近记录</p>
            <button
              type="button"
              className="icon-btn ml-auto size-7 text-[var(--text-muted)]"
              onClick={() => void load()}
              aria-label="刷新收集箱记录"
            >
              {loading ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <RefreshCw className="size-3.5" aria-hidden />}
            </button>
          </div>

          {error ? <p className="text-[11px] text-[var(--danger)]">{error}</p> : null}

          {!loading && logs.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--border)] px-3 py-6 text-center text-[11px] text-[var(--text-muted)]">
              还没有推送记录。用上面的 curl 或飞书/n8n 机器人试一条。
            </p>
          ) : null}

          <ul className="space-y-1.5">
            {logs.map((log) => (
              <li key={log.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
                <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                  <span className="badge" data-tone={log.status === "ok" ? "ok" : "danger"}>
                    {optionLabel(TASK_SOURCES, log.source)}
                  </span>
                  <span>{formatDateTime(log.created_at)}</span>
                  <span className="ml-auto">{Array.isArray(log.parsed) ? log.parsed.length : 0} 条任务</span>
                </div>
                <p className="mt-1 line-clamp-2 break-words text-xs text-[var(--text-soft)]">{log.raw_text}</p>
                {log.error ? <p className="mt-1 text-[11px] text-[var(--danger)]">{log.error}</p> : null}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Modal>
  );
}
