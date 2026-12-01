"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BookOpenText, ListChecks, LogIn, LogOut } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { Modal } from "@/components/ui/Modal";
import { SetupNotice } from "@/components/ui/primitives";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { formatDate, initials } from "@/lib/utils";

export function AccountDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, profile, signOut, configured } = useAuth();
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  const handleSignOut = async () => {
    setBusy(true);
    try {
      await signOut();
      onClose();
      router.push("/");
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="账号" size="sm">
      <div className="space-y-4">
        {!isSupabaseConfigured || !configured ? <SetupNotice compact /> : null}

        {user ? (
          <>
            <div className="flex items-center gap-3">
              <span
                className="grid size-11 shrink-0 place-items-center rounded-full text-base font-bold text-white"
                style={{ background: "linear-gradient(135deg, var(--accent), #22d3ee)" }}
              >
                {initials(profile?.display_name ?? user.email ?? "U")}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {profile?.display_name ?? "未命名"}
                </p>
                <p className="truncate text-xs text-[var(--muted)]">{user.email}</p>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] px-3 py-2">
                <dt className="text-[10.5px] text-[var(--muted)]">当前外观</dt>
                <dd className="font-semibold">{profile?.theme_pref ?? "aurora"}</dd>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] px-3 py-2">
                <dt className="text-[10.5px] text-[var(--muted)]">加入时间</dt>
                <dd className="font-semibold">{formatDate(user.created_at)}</dd>
              </div>
            </dl>

            <div className="grid gap-1.5">
              <Link href="/dashboard" onClick={onClose} className="nav-item">
                <ListChecks size={16} />
                待办工作台
              </Link>
              <Link href="/kb?tab=review" onClick={onClose} className="nav-item">
                <BookOpenText size={16} />
                私有复盘
              </Link>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={busy}
              className="btn btn-danger w-full"
            >
              <LogOut size={15} />
              {busy ? "退出中…" : "退出登录"}
            </button>
          </>
        ) : (
          <>
            <p className="text-sm text-[var(--text-soft)]">
              访客可以浏览主页、公开作品、公开文章与工具箱；登录后才能进入待办工作台、私有复盘并增删改数据。
            </p>
            <Link href="/login" className="btn btn-primary w-full" onClick={onClose}>
              <LogIn size={15} />
              邮箱 + 密码登录
            </Link>
          </>
        )}
      </div>
    </Modal>
  );
}
