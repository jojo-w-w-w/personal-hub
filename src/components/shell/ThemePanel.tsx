"use client";

import { Check, Monitor, Moon, Sun } from "lucide-react";
import { COLOR_MODES, THEME_STYLES } from "@/lib/constants";
import { useAuth } from "@/components/providers/AuthProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/lib/utils";

const MODE_ICON = { light: Sun, dark: Moon, system: Monitor } as const;

export function ThemePanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { style, mode, setStyle, setMode } = useTheme();
  const { user } = useAuth();

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="背景与外观"
      description="3 套背景质感 + 深浅色，登录后自动跟随账号同步。"
      size="sm"
      footer={
        <button type="button" className="btn btn-primary" onClick={onClose}>
          完成
        </button>
      }
    >
      <div className="space-y-5">
        <section>
          <p className="label">背景质感</p>
          <div className="grid grid-cols-3 gap-2">
            {THEME_STYLES.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setStyle(option.value)}
                className="text-left"
                aria-pressed={style === option.value}
              >
                <span
                  className="swatch block"
                  data-swatch={option.value}
                  data-active={style === option.value}
                />
                <span className="mt-1.5 flex items-center gap-1 text-[11.5px] font-semibold">
                  {option.label}
                  {style === option.value ? <Check size={11} className="text-[var(--accent)]" /> : null}
                </span>
                <span className="block text-[10px] leading-tight text-[var(--muted)]">
                  {option.hint}
                </span>
              </button>
            ))}
          </div>
        </section>

        <section>
          <p className="label">显示模式</p>
          <div className="grid grid-cols-3 gap-2">
            {COLOR_MODES.map((option) => {
              const Icon = MODE_ICON[option.value];
              const active = mode === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setMode(option.value)}
                  aria-pressed={active}
                  className={cn(
                    "flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-[11.5px] font-semibold transition",
                    active
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "border-[var(--border)] bg-[var(--surface-soft)] text-[var(--text-soft)]",
                  )}
                >
                  <Icon size={17} />
                  {option.label}
                </button>
              );
            })}
          </div>
        </section>

        <p className="rounded-xl border border-[var(--border)] bg-[var(--surface-soft)] px-3 py-2 text-[11px] leading-relaxed text-[var(--muted)]">
          {user
            ? "偏好会写入 profiles.theme_pref / color_mode，换电脑或 iPad 登录后自动带上。"
            : "未登录时偏好只存在这台设备；登录后会自动同步到云端。"}
        </p>
      </div>
    </Modal>
  );
}
