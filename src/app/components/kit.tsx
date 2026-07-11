import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { Check, X, AlertTriangle, Info, Loader2, ChevronDown } from "lucide-react";

// ─── Helpers ──────────────────────────────────────────────────────────────────
export const cn = (...c: (string | false | undefined | null)[]) => c.filter(Boolean).join(" ");

// ─── Types ────────────────────────────────────────────────────────────────────
export type Screen =
  | "dashboard" | "tasks" | "architecture" | "ide"
  | "search" | "notes" | "files" | "timeline" | "onboarding";

export type NoteType = "bug" | "tech-debt" | "refactor" | "review" | "todo";
export type NoteStatus = "open" | "needs-review" | "resolved" | "archived";
export type TaskStatus = "not-started" | "in-progress" | "blocked" | "review" | "done";
export type Priority = "low" | "medium" | "high" | "critical";

export interface Note {
  id: string; file: string; line: number; mod: string;
  text: string; type: NoteType; status: NoteStatus;
  author: string; time: string; tasks: string[];
  authorHandle?: string; authorRole?: string;
}

export interface SubTask {
  id: string; title: string; status: TaskStatus;
  complexity: string; risk: string; files: string[];
  desc?: string; note?: string | null;
}

export interface Task {
  id: string; title: string; desc: string;
  status: TaskStatus; priority: Priority; deadline: string;
  assignee: string; mod: string; subs: SubTask[]; files: string[];
}

export interface NavTarget {
  screen: Screen;
  focusFile?: string;
  focusLines?: number[];
  focusNote?: string;
  focusTask?: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────
export const BINARY = Array.from({ length: 8000 }, (_, i) =>
  i % 9 === 0 ? " " : i % 31 === 0 ? "\n" : Math.random() > 0.5 ? "1" : "0"
).join("");

export const FILE_LIST = [
  "AuthService.kt", "TokenInterceptor.kt", "SessionManager.kt",
  "MeetingService.kt", "NotificationService.kt", "PushTokenHandler.kt",
  "NotificationSettingsScreen.kt", "PaymentsRepository.kt", "ProfileViewModel.kt",
  "NetworkClient.kt", "AppNavigation.kt", "MeetingInfoViewModel.kt",
];

export const FILE_MOD: Record<string, string> = {
  "AuthService.kt": "Auth", "TokenInterceptor.kt": "Auth", "SessionManager.kt": "Auth",
  "MeetingService.kt": "Meetings", "MeetingInfoViewModel.kt": "Meetings",
  "NotificationService.kt": "Notifications", "PushTokenHandler.kt": "Notifications",
  "NotificationSettingsScreen.kt": "Notifications", "PaymentsRepository.kt": "Payments",
  "ProfileViewModel.kt": "Profile", "NetworkClient.kt": "Network", "AppNavigation.kt": "UI",
};

export const NOTE_TYPES: { value: NoteType; label: string }[] = [
  { value: "bug", label: "Баг" }, { value: "tech-debt", label: "Tech Debt" },
  { value: "refactor", label: "Рефактор" }, { value: "review", label: "Ревью" },
  { value: "todo", label: "TODO" },
];

export const NOTE_TYPE_COLOR: Record<NoteType, ChipColor> = {
  "tech-debt": "amber", bug: "red", refactor: "blue", review: "purple", todo: "muted",
};
export const NOTE_TYPE_LABEL: Record<NoteType, string> = {
  "tech-debt": "TECH DEBT", bug: "БАГ", refactor: "РЕФАКТОР", review: "РЕВЬЮ", todo: "TODO",
};

export const NOTE_STATUS: { value: NoteStatus; label: string; color: ChipColor }[] = [
  { value: "open", label: "Открыта", color: "green" },
  { value: "needs-review", label: "Нужно ревью", color: "amber" },
  { value: "resolved", label: "Решена", color: "blue" },
  { value: "archived", label: "Архив", color: "muted" },
];

export const TASK_STATUS: { value: TaskStatus; label: string; color: ChipColor }[] = [
  { value: "not-started", label: "Не начата", color: "muted" },
  { value: "in-progress", label: "В работе", color: "green" },
  { value: "blocked", label: "Блокирована", color: "red" },
  { value: "review", label: "На ревью", color: "amber" },
  { value: "done", label: "Готова", color: "blue" },
];

export const PRIORITY: { value: Priority; label: string; color: ChipColor }[] = [
  { value: "low", label: "Низкий", color: "muted" },
  { value: "medium", label: "Средний", color: "blue" },
  { value: "high", label: "Высокий", color: "amber" },
  { value: "critical", label: "Критический", color: "red" },
];

export const statusMeta = (s: TaskStatus) => TASK_STATUS.find(x => x.value === s)!;
export const prioMeta = (p: Priority) => PRIORITY.find(x => x.value === p)!;
export const noteStatusMeta = (s: NoteStatus) => NOTE_STATUS.find(x => x.value === s)!;

// ─── Primitives ───────────────────────────────────────────────────────────────
export type ChipColor = "green" | "amber" | "red" | "muted" | "blue" | "purple";

const CHIP: Record<ChipColor, string> = {
  green: "bg-[#00e676]/10 text-[#00e676] border-[#00e676]/28",
  amber: "bg-[#f59e0b]/10 text-[#f59e0b] border-[#f59e0b]/28",
  red: "bg-[#ef4444]/10 text-[#ef4444] border-[#ef4444]/28",
  muted: "bg-[#131d13] text-[#5c7a5c] border-[#1e2e1e]",
  blue: "bg-[#3b82f6]/10 text-[#60a5fa] border-[#3b82f6]/28",
  purple: "bg-[#8b5cf6]/10 text-[#a78bfa] border-[#8b5cf6]/28",
};

// Роль/специальность автора заметки → чип (label + цвет). Значения совпадают с бэкендом (User.specialty).
const ROLE_META: Record<string, { label: string; color: ChipColor }> = {
  Backend: { label: "Backend", color: "blue" },
  Frontend: { label: "Frontend", color: "green" },
  Fullstack: { label: "Fullstack", color: "purple" },
  QA: { label: "QA", color: "red" },
  Analyst: { label: "Аналитик", color: "amber" },
  DevOps: { label: "DevOps", color: "amber" },
  Design: { label: "Дизайнер", color: "purple" },
  PM: { label: "PM", color: "purple" },
};

export function roleMeta(role?: string): { label: string; color: ChipColor } | null {
  if (!role) return null;
  return ROLE_META[role] ?? { label: role, color: "muted" };
}

export function Chip({ label, color = "muted", dot }: { label: string; color?: ChipColor; dot?: boolean }) {
  const dotColor: Record<ChipColor, string> = {
    green: "bg-[#00e676]", amber: "bg-[#f59e0b]", red: "bg-[#ef4444]",
    muted: "bg-[#5c7a5c]", blue: "bg-[#60a5fa]", purple: "bg-[#a78bfa]",
  };
  return (
    <span className={cn("inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-mono border leading-none", CHIP[color])}>
      {dot && <span className={cn("w-1.5 h-1.5 rounded-full", dotColor[color])} />}
      {label}
    </span>
  );
}

export function Card({ children, className, glow, onClick, hover }: {
  children: React.ReactNode; className?: string; glow?: boolean;
  onClick?: () => void; hover?: boolean;
}) {
  return (
    <div onClick={onClick}
      className={cn("rounded bg-[#0d150d] border border-[#1a2d1a]",
        glow && "shadow-[0_0_24px_rgba(0,230,118,0.06)] border-[#00e676]/20",
        (hover || onClick) && "transition-colors hover:border-[#00e676]/25 cursor-pointer",
        className)}>
      {children}
    </div>
  );
}

export function SLabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("text-xs font-mono text-[#3d6a3d] uppercase tracking-widest mb-2", className)}>{children}</div>;
}

export function BinaryBg() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none select-none" aria-hidden>
      <div className="opacity-[0.02] font-mono text-[#00e676] text-[10px] leading-[14px] whitespace-pre-wrap break-all">{BINARY}</div>
    </div>
  );
}

type BtnVariant = "primary" | "secondary" | "ghost" | "danger";
const BTN: Record<BtnVariant, string> = {
  primary: "bg-[#00e676]/12 border-[#00e676]/35 text-[#00e676] hover:bg-[#00e676]/18",
  secondary: "bg-[#131d13] border-[#1e3a1e] text-[#7ab87a] hover:border-[#2a4a2a] hover:text-[#9ab89a]",
  ghost: "border-transparent text-[#5c7a5c] hover:text-[#9ab89a] hover:bg-[#0f1a0f]",
  danger: "bg-[#ef4444]/10 border-[#ef4444]/30 text-[#ef4444] hover:bg-[#ef4444]/16",
};

export function Button({ children, variant = "primary", size = "md", icon: Icon, onClick, disabled, loading, className, type }: {
  children?: React.ReactNode; variant?: BtnVariant; size?: "sm" | "md";
  icon?: React.ComponentType<{ size?: number; className?: string }>;
  onClick?: () => void; disabled?: boolean; loading?: boolean; className?: string; type?: "button" | "submit";
}) {
  return (
    <button type={type || "button"} onClick={onClick} disabled={disabled || loading}
      className={cn("inline-flex items-center justify-center gap-1.5 rounded border font-semibold transition-all",
        size === "sm" ? "px-2.5 py-1.5 text-xs" : "px-4 py-2.5 text-sm",
        BTN[variant], (disabled || loading) && "opacity-40 cursor-not-allowed", className)}>
      {loading ? <Loader2 size={size === "sm" ? 12 : 14} className="animate-spin" /> : Icon && <Icon size={size === "sm" ? 12 : 14} />}
      {children}
    </button>
  );
}

export function IconButton({ icon: Icon, onClick, active, label, badge }: {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  onClick?: () => void; active?: boolean; label?: string; badge?: number;
}) {
  return (
    <button onClick={onClick} title={label}
      className={cn("relative w-8 h-8 rounded flex items-center justify-center border transition-all",
        active ? "bg-[#00e676]/10 border-[#00e676]/30 text-[#00e676]" : "border-[#1a2d1a] text-[#5c7a5c] hover:text-[#9ab89a] hover:border-[#2a4a2a]")}>
      <Icon size={15} />
      {badge ? <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-[#00e676] text-[#000] text-[10px] font-bold flex items-center justify-center">{badge}</span> : null}
    </button>
  );
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#131d13] border border-[#1e3a1e] text-xs font-mono text-[#5c7a5c]">{children}</kbd>;
}

export function Spinner({ size = 14 }: { size?: number }) {
  return <Loader2 size={size} className="animate-spin text-[#00e676]" />;
}

// ─── Dropdown ─────────────────────────────────────────────────────────────────
export function Dropdown<T extends string>({ value, options, onChange, label, render }: {
  value: T;
  options: { value: T; label: string; color?: ChipColor }[];
  onChange: (v: T) => void; label?: string;
  render?: (opt: { value: T; label: string; color?: ChipColor }) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  const cur = options.find(o => o.value === value);
  return (
    <div ref={ref} className="relative">
      {label && <SLabel>{label}</SLabel>}
      <button onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded bg-[#131d13] border border-[#1e3a1e] text-sm hover:border-[#2a4a2a] transition-colors">
        <span className="flex items-center">{cur && (render ? render(cur) : <Chip label={cur.label} color={cur.color} dot />)}</span>
        <ChevronDown size={13} className={cn("text-[#3d6a3d] transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="absolute z-30 mt-1 w-full rounded bg-[#0d150d] border border-[#2a4a2a] shadow-2xl py-1">
          {options.map(o => (
            <button key={o.value} onClick={() => { onChange(o.value); setOpen(false); }}
              className={cn("w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-[#0f1a0f] transition-colors",
                o.value === value && "bg-[#00e676]/6")}>
              {render ? render(o) : <Chip label={o.label} color={o.color} dot />}
              {o.value === value && <Check size={13} className="text-[#00e676]" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Toasts ───────────────────────────────────────────────────────────────────
export type ToastKind = "success" | "info" | "warning" | "error";
export interface Toast { id: number; kind: ToastKind; title: string; desc?: string; }

const ToastCtx = createContext<(t: Omit<Toast, "id">) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = (t: Omit<Toast, "id">) => {
    const id = Date.now() + Math.random();
    setToasts(p => [...p, { ...t, id }]);
    setTimeout(() => setToasts(p => p.filter(x => x.id !== id)), 4000);
  };
  const dismiss = (id: number) => setToasts(p => p.filter(x => x.id !== id));
  const meta: Record<ToastKind, { icon: React.ComponentType<{ size?: number; className?: string }>; color: string }> = {
    success: { icon: Check, color: "text-[#00e676] border-[#00e676]/30" },
    info: { icon: Info, color: "text-[#60a5fa] border-[#3b82f6]/30" },
    warning: { icon: AlertTriangle, color: "text-[#f59e0b] border-[#f59e0b]/30" },
    error: { icon: X, color: "text-[#ef4444] border-[#ef4444]/30" },
  };
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2 w-80">
        {toasts.map(t => {
          const M = meta[t.kind];
          return (
            <div key={t.id}
              className={cn("flex items-start gap-3 p-3.5 rounded-lg bg-[#0d150d] border shadow-[0_0_32px_rgba(0,0,0,0.5)] animate-[slideIn_0.2s_ease]", M.color)}
              style={{ animation: "fadeIn 0.2s ease" }}>
              <M.icon size={16} className="shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold text-[#c9d8c5]">{t.title}</div>
                {t.desc && <div className="text-xs text-[#6a8a6a] mt-0.5 leading-relaxed">{t.desc}</div>}
              </div>
              <button onClick={() => dismiss(t.id)} className="text-[#3d6a3d] hover:text-[#7ab87a] shrink-0"><X size={14} /></button>
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}
