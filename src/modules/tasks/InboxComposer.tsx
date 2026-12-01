"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Loader2, Sparkles, Wand2, X } from "lucide-react";

import { useToast } from "@/components/providers/ToastProvider";
import { logInbox } from "@/lib/data/inbox";
import { createTasks } from "@/lib/data/tasks";
import { parseQuickInput, describeDraft } from "@/lib/parse/quick-parse";
import type { Task, TaskDraft } from "@/lib/types";
import { cn } from "@/lib/utils";

type ExtractMode = "local" | "llm";

export function InboxComposer({ onCreated }: { onCreated: (tasks: Task[]) => void }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [mode, setMode] = useState<ExtractMode>("local");
  const [submitting, setSubmitting] = useState(false);
  const [aiDrafts, setAiDrafts] = useState<TaskDraft[] | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // 只为拿到「是否配置了大模型」这一位信息，不发送任何内容
  useEffect(() => {
    let alive = true;
    fetch("/api/extract")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { mode?: ExtractMode } | null) => {
        if (alive && data?.mode === "llm") setMode("llm");
      })
      .catch(() => {
        /* 保持本地解析 */
      });
    return () => {
      alive = false;
    };
  }, []);

  const localPreview = useMemo(() => {
    if (!text.trim()) return { drafts: [] as TaskDraft[], segments: 0 };
    return parseQuickInput(text);
  }, [text]);

  // 输入变化后，之前的大模型结果立即失效，回到实时本地预览
  const [textKey, setTextKey] = useState(text);
  if (textKey !== text) {
    setTextKey(text);
    if (aiDrafts) setAiDrafts(null);
  }

  const drafts = aiDrafts ?? localPreview.drafts;

  async function enhance() {
    if (!text.trim()) return;
    setAiError(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/extract", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!response.ok) throw new Error("提取接口暂时不可用");
      const data = (await response.json()) as { tasks?: TaskDraft[] };
      if (!data.tasks || data.tasks.length === 0) throw new Error("没有识别出任务");
      setAiDrafts(data.tasks);
      toast(`AI 识别出 ${data.tasks.length} 条待办`);
    } catch (cause) {
      setAiError(cause instanceof Error ? cause.message : "AI 提取失败，已保留本地解析结果");
    } finally {
      setSubmitting(false);
    }
  }

  async function commit() {
    const list = drafts.length > 0 ? drafts : localPreview.drafts;
    if (list.length === 0) {
      toast("先写点什么，例如「今晚22:00 提交周报」", "error");
      return;
    }
    setSubmitting(true);
    try {
      const created = await createTasks(list, "ai");
      await logInbox({
        source: "ai",
        raw_text: text,
        parsed: list,
        task_ids: created.map((task) => task.id),
      }).catch(() => {
        /* 收据失败不影响待办本身 */
      });
      onCreated(created);
      toast(`已收进 ${created.length} 条待办`);
      setText("");
      setAiDrafts(null);
      setOpen(false);
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : "写入失败", "error");
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          window.setTimeout(() => inputRef.current?.focus(), 60);
        }}
        className="glass-card flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left transition-colors hover:border-[var(--border-strong)]"
        aria-expanded={false}
        aria-controls="inbox-composer"
      >
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
          <Sparkles className="size-3.5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1 truncate text-sm text-[var(--text-muted)]">
          AI 收集箱 · 一句话记待办，能听懂「今晚22:00」「本周五」「3天后」
        </span>
        <span className="hidden shrink-0 text-[11px] text-[var(--text-muted)] sm:inline">
          {mode === "llm" ? "大模型增强" : "本地解析"}
        </span>
        <ChevronDown className="size-4 shrink-0 text-[var(--text-muted)]" aria-hidden />
      </button>
    );
  }

  return (
    <section id="inbox-composer" className="glass-card p-3.5" aria-label="AI 收集箱">
      <div className="mb-2 flex items-center gap-2">
        <span className="grid size-7 place-items-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
          <Sparkles className="size-3.5" aria-hidden />
        </span>
        <p className="flex-1 text-sm font-medium">AI 收集箱</p>
        <span className="badge" data-tone={mode === "llm" ? "accent" : "muted"}>
          {mode === "llm" ? "大模型增强" : "本地规则解析"}
        </span>
        <button
          type="button"
          className="icon-btn size-8 text-[var(--text-muted)]"
          onClick={() => setOpen(false)}
          aria-label="收起收集箱"
        >
          {open ? <ChevronUp className="size-4" aria-hidden /> : null}
        </button>
      </div>

      <textarea
        ref={inputRef}
        className="textarea min-h-[76px] resize-y"
        rows={3}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={"可以一次写多行，例如：\n今晚22:00 提交周报\n明天下午3点 和设计师对稿 #设计\n3天后 复盘本周 KPT"}
        aria-label="待办原文"
      />

      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
        <span>支持：</span>
        {["今晚22:00", "明天下午3点", "本周五", "3天后", "#标签", "多行拆分"].map((hint) => (
          <button
            key={hint}
            type="button"
            className="tag transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
            onClick={() => setText((prev) => (prev.trim() ? `${prev.trimEnd()}\n${hint} ` : `${hint} `))}
          >
            {hint}
          </button>
        ))}
      </div>

      {drafts.length > 0 ? (
        <div className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] p-2.5">
          <p className="mb-1.5 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
            <Wand2 className="size-3" aria-hidden />
            预览 · 将创建 {drafts.length} 条
            {localPreview.segments > 1 ? `（原文拆成 ${localPreview.segments} 段）` : ""}
          </p>
          <ul className="space-y-1.5">
            {drafts.map((draft, index) => (
              <li
                key={`${draft.title}-${index}`}
                className="flex items-start gap-2 rounded-lg bg-[var(--surface)] px-2 py-1.5 text-xs"
              >
                <span className="mt-0.5 font-mono text-[10px] text-[var(--text-muted)]">{index + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{draft.title}</span>
                  <span className="mt-0.5 block text-[11px] text-[var(--text-muted)]">{describeDraft(draft)}</span>
                </span>
                <button
                  type="button"
                  className="icon-btn size-6 shrink-0 text-[var(--text-muted)] hover:text-[var(--danger)]"
                  onClick={() => setAiDrafts(drafts.filter((_, i) => i !== index))}
                  aria-label={`移除第 ${index + 1} 条`}
                >
                  <X className="size-3" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {aiError ? (
        <p role="alert" className="mt-2 text-[11px] text-[var(--warn)]">
          {aiError}
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-primary btn-sm" onClick={commit} disabled={submitting}>
          {submitting ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Sparkles className="size-3.5" aria-hidden />}
          收进待办
        </button>
        <button
          type="button"
          className={cn("btn btn-ghost btn-sm", mode !== "llm" && "opacity-60")}
          onClick={enhance}
          disabled={submitting || mode !== "llm"}
          title={mode === "llm" ? "调用大模型重新提取" : "未配置 LLM_API_KEY，使用本地规则解析"}
        >
          <Wand2 className="size-3.5" aria-hidden />
          AI 增强提取
        </button>
        {text ? (
          <button
            type="button"
            className="btn btn-ghost btn-sm ml-auto"
            onClick={() => {
              setText("");
              setAiDrafts(null);
              setAiError(null);
            }}
          >
            清空
          </button>
        ) : null}
      </div>
    </section>
  );
}
