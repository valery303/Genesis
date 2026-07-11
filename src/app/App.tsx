import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  LayoutDashboard, ListChecks, GitBranch, Code2, Search, StickyNote,
  FolderOpen, Activity, RefreshCw, ChevronRight,
  AlertTriangle, Plus, Check, Zap, FileCode, ChevronDown, ChevronUp,
  Eye, Link2, BookOpen, Bell, User, Sparkles, X,
  Search as SearchIcon, ArrowRight, Loader2, Filter,
} from "lucide-react";
import {
  cn, Chip, Card, SLabel, BinaryBg, Button, IconButton, Kbd, Dropdown,
  Screen, NavTarget, Note, Task, TaskStatus, Priority, FILE_MOD,
  NOTE_TYPE_COLOR, NOTE_TYPE_LABEL, NOTE_STATUS, TASK_STATUS, PRIORITY,
  statusMeta, prioMeta, noteStatusMeta, roleMeta, useToast, ToastProvider,
} from "./components/kit";
import {
  NoteComposer, NewTaskModal, CreateTaskFromCode, CommandPalette,
  AIAssistant, SettingsModal, NotificationsMenu, AuthProfileMenu, LoginModal, ProfileModal,
} from "./components/overlays";
import {
  api, type AuthUser, type AIBreakdownResponse, type AISearchResponse,
  type ModuleInfo, type FileInfo, type DashboardStats, type CodeLine, type ActivityLogEntry, type ArchitectureEdge,
} from "./api";

const ROW_H = 28;

// Чип роли автора заметки: приоритет — реальная роль из бэкенда (note.authorRole),
// иначе эвристика по имени/нику (для заметок без привязанного пользователя).
function noteRoleChip(note: Note): { label: string; color: ChipColor } | null {
  if (note.authorRole) return roleMeta(note.authorRole);
  const a = (note.authorHandle || note.author || "").toLowerCase();
  if (/\bqa\b|test|тест/.test(a)) return { label: "QA", color: "red" };
  if (/front|фронт|_fe\b/.test(a)) return { label: "Frontend", color: "green" };
  if (/back|бэк|бек|_be\b/.test(a)) return { label: "Backend", color: "blue" };
  if (/lead|тимлид|pm|manager|менедж/.test(a)) return { label: "Fullstack", color: "purple" };
  return null;
}

// ─── Sidebar ──────────────────────────────────────────────────────────────────
const NAV = [
  { id: "dashboard" as Screen, icon: LayoutDashboard, label: "Dashboard" },
  { id: "tasks" as Screen, icon: ListChecks, label: "Задачи" },
  { id: "architecture" as Screen, icon: GitBranch, label: "Архитектура" },
  { id: "ide" as Screen, icon: Code2, label: "IDE View" },
  { id: "search" as Screen, icon: Search, label: "AI-поиск" },
  { id: "notes" as Screen, icon: StickyNote, label: "Заметки" },
  { id: "files" as Screen, icon: FolderOpen, label: "Файлы" },
  { id: "timeline" as Screen, icon: Activity, label: "Активность" },
];

function Sidebar({ active, go, counts }: { active: Screen; go: (n: NavTarget) => void; counts: { tasks: number; notes: number } }) {
  return (
    <div className="w-[224px] shrink-0 flex flex-col bg-[#080c08] border-r border-[#1a2d1a] h-full">
      <div className="px-5 py-4 border-b border-[#1a2d1a]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded bg-[#00e676]/10 border border-[#00e676]/30 flex items-center justify-center">
            <Zap size={16} className="text-[#00e676]" />
          </div>
          <div>
            <div className="text-sm font-semibold text-[#c9d8c5]">AI Planner</div>
            <div className="text-xs font-mono text-[#3d6a3d]">for Developers</div>
          </div>
        </div>
      </div>
      <nav className="flex-1 py-2 overflow-y-auto">
        {NAV.map(({ id, icon: Icon, label }) => {
          const on = active === id;
          const badge = id === "tasks" ? counts.tasks : id === "notes" ? counts.notes : 0;
          return (
            <button key={id} onClick={() => go({ screen: id })}
              className={cn("w-full flex items-center gap-3 px-4 py-3 text-sm transition-all group border-r-2",
                on ? "bg-[#00e676]/8 text-[#00e676] border-r-[#00e676]" : "text-[#5c7a5c] hover:text-[#9ab89a] hover:bg-[#0a0f0a] border-r-transparent")}>
              <Icon size={15} className={on ? "text-[#00e676]" : "text-[#3d6a3d] group-hover:text-[#5c8a5c]"} />
              <span className="font-medium flex-1 text-left">{label}</span>
              {badge > 0 && <span className="text-xs font-mono text-[#3d6a3d]">{badge}</span>}
            </button>
          );
        })}
      </nav>
      <div className="border-t border-[#1a2d1a] p-4">
        <button onClick={() => go({ screen: "onboarding" })}
          className={cn("w-full flex items-center gap-3 px-1 py-2 text-sm transition-all", active === "onboarding" ? "text-[#00e676]" : "text-[#3d6a3d] hover:text-[#5c8a5c]")}>
          <BookOpen size={14} /><span>Getting Started</span>
        </button>
      </div>
    </div>
  );
}

// ─── TopBar ───────────────────────────────────────────────────────────────────
function TopBar({ onPalette, onNewNote, onAI, aiOpen, onSettings, onProfile, go, user, onLogin, onLogout, onSwitchProfile, onSync, syncing }: {
  onPalette: () => void; onNewNote: () => void; onAI: () => void; aiOpen: boolean;
  onSettings: () => void; onProfile: () => void; go: (n: NavTarget) => void;
  user: AuthUser | null; onLogin: () => void; onLogout: () => void; onSwitchProfile: () => void;
  onSync: () => void; syncing: boolean;
}) {
  const [notif, setNotif] = useState(false);
  const [profile, setProfile] = useState(false);
  const [project, setProject] = useState(false);

  return (
    <div className="h-12 shrink-0 flex items-center gap-3 px-4 bg-[#080c08] border-b border-[#1a2d1a]">
      <div className="relative">
        <button onClick={() => setProject(!project)} className="flex items-center gap-2 px-2.5 py-1.5 rounded border border-[#1a2d1a] hover:border-[#2a4a2a] transition-colors">
          <div className="w-2 h-2 rounded-full bg-[#00e676] shadow-[0_0_6px_#00e676]" />
          <span className="text-sm font-semibold text-[#c9d8c5]">Planify</span>
          <ChevronDown size={12} className="text-[#3d6a3d]" />
        </button>
        {project && (
          <div className="absolute left-0 top-10 z-40 w-52 rounded-lg bg-[#0d150d] border border-[#2a4a2a] shadow-2xl py-1" onMouseLeave={() => setProject(false)}>
            {[["Planify", true], ["Meetly API", false], ["PayCore SDK", false]].map(([n, on]) => (
              <button key={n as string} className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-[#7a9a7a] hover:bg-[#0f1a0f] transition-colors">
                <div className={cn("w-1.5 h-1.5 rounded-full", on ? "bg-[#00e676]" : "bg-[#2a4a2a]")} />{n}
                {on && <Check size={13} className="text-[#00e676] ml-auto" />}
              </button>
            ))}
          </div>
        )}
      </div>

      <button onClick={onPalette} className="flex items-center gap-2 px-3 py-1.5 rounded bg-[#0d150d] border border-[#1a2d1a] hover:border-[#2a4a2a] transition-colors w-72 text-left">
        <SearchIcon size={13} className="text-[#3d6a3d]" />
        <span className="text-sm text-[#3d6a3d] flex-1">Поиск или команда…</span>
        <Kbd>вЊK</Kbd>
      </button>

      <div className="ml-auto flex items-center gap-2">
        <Button size="sm" variant="secondary" icon={StickyNote} onClick={onNewNote}>Заметка</Button>
        <Button size="sm" icon={syncing ? undefined : RefreshCw} loading={syncing} onClick={onSync}>Синхр. с IDE</Button>
        <div className="w-px h-5 bg-[#1a2d1a] mx-1" />
        <IconButton icon={Sparkles} onClick={onAI} active={aiOpen} label="AI Assistant" />
        <div className="relative">
          <IconButton icon={Bell} onClick={() => setNotif(!notif)} badge={4} label="Уведомления" />
          <NotificationsMenu open={notif} onClose={() => setNotif(false)} onGo={go} />
        </div>
        <div className="relative">
          <button onClick={() => setProfile(!profile)} className="h-8 rounded-full bg-[#00e676]/12 border border-[#00e676]/30 flex items-center gap-2 px-2.5 text-[#00e676] hover:bg-[#00e676]/18 transition-colors">
            <span className="w-5 h-5 rounded-full bg-[#00e676]/16 flex items-center justify-center text-[11px] font-bold">
              {user?.full_name?.[0] || user?.username?.[0] || "?"}
            </span>
            <span className="text-xs font-mono hidden sm:block">{user ? "Профиль" : "Войти"}</span>
          </button>
          <AuthProfileMenu
            open={profile}
            onClose={() => setProfile(false)}
            onSettings={onSettings}
            onProfile={onProfile}
            user={user}
            onLogin={onLogin}
            onLogout={onLogout}
            onSwitchProfile={onSwitchProfile}
          />
        </div>
      </div>
    </div>
  );
}

function timeAgo(iso: string | null): string {
  if (!iso) return "ещё не было";
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "только что";
  if (minutes < 60) return `${minutes} мин назад`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ч назад`;
  return `${Math.floor(hours / 24)} дн назад`;
}

function SyncBar({ stats, lastSyncedAt }: { stats: DashboardStats | null; lastSyncedAt: string | null }) {
  return (
    <div className="flex items-center gap-2 px-6 py-1.5 bg-[#080c08] border-b border-[#1a2d1a] text-xs font-mono">
      <div className="w-1.5 h-1.5 rounded-full bg-[#00e676] shadow-[0_0_6px_#00e676]" />
      <span className="text-[#3d6a3d]">Codebase synced</span><span className="text-[#7ab87a]">{timeAgo(lastSyncedAt)}</span>
      <span className="text-[#1e3a1e] mx-1">·</span><span className="text-[#00e676]">{stats?.filesIndexed ?? 0} файлов</span>
      <span className="text-[#1e3a1e] mx-1">·</span>
      <AlertTriangle size={11} className="text-[#f59e0b]" /><span className="text-[#5c7a5c]">{stats?.highRiskModules ?? 0} high-risk dependency</span>
    </div>
  );
}

function Crumbs({ items }: { items: string[] }) {
  return (
    <div className="flex items-center gap-2 text-xs font-mono text-[#3d6a3d] mb-4">
      {items.map((c, i) => (
        <React.Fragment key={c}>
          {i > 0 && <ChevronRight size={11} />}
          <span className={i === items.length - 1 ? "text-[#7ab87a]" : ""}>{c}</span>
        </React.Fragment>
      ))}
    </div>
  );
}

// ─── Screen 1: Dashboard ──────────────────────────────────────────────────────
function DashboardScreen({ tasks, notes, modules, files, stats, go, onNewTask }: {
  tasks: Task[]; notes: Note[]; modules: ModuleInfo[]; files: FileInfo[]; stats: DashboardStats | null;
  go: (n: NavTarget) => void; onNewTask: () => void;
}) {
  const topTask = tasks.find(t => t.status !== "done");
  const startingPoints = [...files].filter(f => f.risk === "High").slice(0, 3);
  return (
    <div className="flex-1 overflow-y-auto p-6 relative">
      <BinaryBg />
      <div className="relative z-10 max-w-[1400px] mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-semibold text-[#c9d8c5]">Planify</h1>
            <p className="text-sm font-mono text-[#3d6a3d] mt-1">Текущее состояние проекта · {tasks.length} активных задач</p>
          </div>
          <Button icon={Sparkles} onClick={onNewTask}>Новая задача</Button>
        </div>

        <div className="grid grid-cols-[1fr_320px] gap-5">
          <div className="space-y-5">
            <div className="grid grid-cols-4 gap-3">
              {[
                { label: "Активных задач", value: String(tasks.length), color: "text-[#00e676]" },
                { label: "Привязанных заметок", value: String(notes.length), color: "text-[#60a5fa]" },
                { label: "Высокая связность", value: String(stats?.highRiskModules ?? 0), color: "text-[#f59e0b]" },
                { label: "Файлов в индексе", value: String(stats?.filesIndexed ?? 0), color: "text-[#7ab87a]" },
              ].map(s => (
                <Card key={s.label} className="p-4">
                  <div className={cn("text-3xl font-mono font-bold", s.color)}>{s.value}</div>
                  <div className="text-sm text-[#4a6a4a] mt-1.5">{s.label}</div>
                </Card>
              ))}
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <SLabel className="mb-0">Что сейчас важно</SLabel>
                <button onClick={() => go({ screen: "tasks" })} className="text-xs font-mono text-[#3d6a3d] hover:text-[#00e676]">все задачи →</button>
              </div>
              <div className="space-y-2">
                {tasks.map(t => {
                  const sm = statusMeta(t.status), pm = prioMeta(t.priority);
                  const done = t.subs.filter(s => s.status === "done").length;
                  return (
                    <Card key={t.id} className="p-4" onClick={() => go({ screen: "tasks", focusTask: t.id })}>
                      <div className="flex items-start gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2 flex-wrap">
                            <span className="text-xs font-mono text-[#3d6a3d]">{t.id}</span>
                            <Chip label={sm.label.toUpperCase()} color={sm.color} dot />
                            <Chip label={pm.label.toUpperCase()} color={pm.color} dot />
                            <span className="text-xs font-mono text-[#3d6a3d] ml-auto">дедлайн {t.deadline.split(" ").slice(0, 2).join(" ")}</span>
                          </div>
                          <div className="text-base font-medium text-[#b8ccb8]">{t.title}</div>
                          <div className="flex items-center gap-3 mt-2 flex-wrap">
                            <span className="text-xs font-mono text-[#4a6a4a]">подзадач: {done}/{t.subs.length}</span>
                            <span className="text-xs font-mono text-[#3d6a3d]">Linked to {t.files.length} files</span>
                          </div>
                        </div>
                        <ChevronRight size={15} className="text-[#2a4a2a] shrink-0 mt-1" />
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <SLabel className="mb-0">Карта проекта</SLabel>
                <button onClick={() => go({ screen: "architecture" })} className="text-xs font-mono text-[#3d6a3d] hover:text-[#00e676]">карта архитектуры →</button>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {modules.length === 0 && <p className="text-sm text-[#3d6a3d] col-span-4">Нет проиндексированных модулей — нажми «Синхр. с IDE».</p>}
                {modules.map(m => (
                  <button key={m.name} onClick={() => go({ screen: "architecture" })}
                    className={cn("p-3 rounded border text-left hover:opacity-85 transition-all", m.bg)}>
                    <div className={cn("text-sm font-semibold", m.color)}>{m.name}</div>
                    <div className="text-xs font-mono text-[#3d6a3d] mt-1">{m.files} файлов · {m.tasks} задач</div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <SLabel className="mb-0">Последние заметки</SLabel>
                <button onClick={() => go({ screen: "notes" })} className="text-xs font-mono text-[#3d6a3d] hover:text-[#00e676]">все заметки →</button>
              </div>
              <div className="space-y-2">
                {notes.slice(0, 3).map(n => (
                  <Card key={n.id} className="p-3 flex items-center gap-3" onClick={() => go({ screen: "notes", focusNote: n.id })}>
                    <StickyNote size={14} className="text-[#3d6a3d] shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-mono text-[#3d6a3d] mb-0.5">{n.file}:{n.line}</div>
                      <div className="text-sm text-[#8aaa8a] truncate">{n.text}</div>
                    </div>
                    <span className="text-xs font-mono text-[#2a4a2a] shrink-0">{n.time}</span>
                  </Card>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <Card className="p-4" glow>
              <div className="flex items-center gap-2 mb-3">
                <div className="w-2 h-2 rounded-full bg-[#00e676] shadow-[0_0_6px_#00e676]" />
                <span className="text-xs font-mono text-[#00e676] uppercase tracking-widest">AI Summary</span>
              </div>
              <p className="text-sm text-[#7a9a7a] leading-relaxed">
                В проекте <span className="text-[#c9d8c5] font-medium">{tasks.length} активных задач</span>, <span className="text-[#c9d8c5] font-medium">{notes.length} заметок</span> и <span className="text-[#f59e0b] font-medium">{stats?.highRiskModules ?? 0} модулей с высокой связностью</span>.
              </p>
              {topTask ? (
                <p className="text-sm text-[#7a9a7a] leading-relaxed mt-2">
                  Для задачи <span className="text-[#00e676]">«{topTask.title}»</span> рекомендуется начать с <span className="text-[#c9d8c5]">{topTask.files[0] || "связанного файла"}</span>.
                </p>
              ) : (
                <p className="text-sm text-[#7a9a7a] leading-relaxed mt-2">Нет активных задач — создай новую, чтобы получить рекомендацию.</p>
              )}
            </Card>
            <Card className="p-4">
              <SLabel>Recommended starting point</SLabel>
              {startingPoints.length ? startingPoints.map((f, i) => (
                <button key={f.name} onClick={() => go({ screen: "ide", focusFile: f.name })} className="w-full flex items-center gap-3 py-1.5 text-left group">
                  <span className="text-xs font-mono text-[#2a4a2a] w-6">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <div className="text-sm font-mono text-[#7ab87a] group-hover:text-[#00e676] transition-colors">{f.name}</div>
                    <div className="text-xs text-[#3d6a3d]">{f.purpose}</div>
                  </div>
                </button>
              )) : <p className="text-sm text-[#3d6a3d]">Синхронизируй кодовую базу, чтобы увидеть рекомендации.</p>}
            </Card>
            <Card className="p-4">
              <SLabel>Быстрые действия</SLabel>
              <div className="space-y-2">
                {([
                  { icon: Search, label: "AI-поиск по коду", screen: "search" as Screen },
                  { icon: GitBranch, label: "Карта архитектуры", screen: "architecture" as Screen },
                  { icon: Code2, label: "Открыть IDE View", screen: "ide" as Screen },
                ] as const).map(a => (
                  <button key={a.label} onClick={() => go({ screen: a.screen })}
                    className="w-full flex items-center gap-2.5 p-3 rounded border border-[#1a2d1a] text-[#4a6a4a] hover:text-[#00e676] hover:border-[#00e676]/25 hover:bg-[#00e676]/4 transition-all text-sm font-medium">
                    <a.icon size={14} />{a.label}
                  </button>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Subtask Drawer ───────────────────────────────────────────────────────────
function SubtaskDrawer({ sub, onClose, go }: { sub: Task["subs"][0] | null; onClose: () => void; go: (n: NavTarget) => void }) {
  if (!sub) return null;
  const sm = statusMeta(sub.status);
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/55" onClick={onClose} />
      <div className="relative z-10 w-[420px] h-full bg-[#0a100a] border-l border-[#00e676]/20 shadow-2xl overflow-y-auto" style={{ animation: "slideLeft 0.2s ease" }}>
        <div className="sticky top-0 bg-[#0a100a] border-b border-[#1a2d1a] px-5 py-4 flex items-center justify-between z-10">
          <div className="flex items-center gap-2"><span className="text-xs font-mono text-[#3d6a3d]">{sub.id}</span><Chip label={sm.label} color={sm.color} dot /></div>
          <button onClick={onClose} className="text-[#3d6a3d] hover:text-[#7ab87a] p-1"><X size={18} /></button>
        </div>
        <div className="p-5 space-y-5">
          <h3 className="text-lg font-semibold text-[#c9d8c5] leading-snug">{sub.title}</h3>
          <div className="flex gap-2">
            <Chip label={`СЛОЖНОСТЬ: ${sub.complexity.toUpperCase()}`} color={sub.complexity === "High" ? "red" : sub.complexity === "Medium" ? "amber" : "muted"} />
            <Chip label={`РИСК: ${sub.risk.toUpperCase()}`} color={sub.risk === "High" ? "red" : sub.risk === "Medium" ? "amber" : "muted"} />
          </div>
          {sub.desc && <div><SLabel>Описание</SLabel><p className="text-sm text-[#8aaa8a] leading-relaxed">{sub.desc}</p></div>}
          <Card className="p-3" glow>
            <div className="flex items-center gap-2 mb-1.5"><Zap size={13} className="text-[#00e676]" /><span className="text-xs font-mono text-[#00e676] uppercase tracking-widest">AI пояснение</span></div>
            <p className="text-sm text-[#7a9a7a] leading-relaxed">Затрагивает {sub.files.length} файла. {sub.risk === "High" ? "Высокий риск — покрой тестами перед изменениями." : "Изменения относительно безопасны."}</p>
          </Card>
          <div>
            <SLabel>Чеклист</SLabel>
            {["Изучить текущую реализацию", "Внести изменения", "Покрыть тестами"].map((c, i) => (
              <div key={c} className="flex items-center gap-2.5 py-1.5 text-sm">
                <div className={cn("w-4 h-4 rounded border flex items-center justify-center", i === 0 && sub.status !== "not-started" ? "bg-[#00e676]/15 border-[#00e676]/40" : "border-[#1e3e1e]")}>
                  {i === 0 && sub.status !== "not-started" && <Check size={10} className="text-[#00e676]" />}
                </div>
                <span className={i === 0 && sub.status !== "not-started" ? "text-[#3d6a3d] line-through" : "text-[#8aaa8a]"}>{c}</span>
              </div>
            ))}
          </div>
          <div>
            <SLabel>Связанные файлы</SLabel>
            {sub.files.map(f => (
              <button key={f} onClick={() => go({ screen: "ide", focusFile: f, focusLines: [6, 11] })} className="w-full flex items-center gap-2 text-sm font-mono text-[#5c7a5c] hover:text-[#00e676] py-1 transition-colors">
                <FileCode size={11} className="text-[#2a4a2a]" />{f}
              </button>
            ))}
          </div>
          {sub.note && <div><SLabel>Заметка</SLabel><div className="text-sm text-[#8aaa8a] bg-[#0f1a0f] border border-[#1e2e1e] border-l-2 border-l-[#f59e0b]/50 p-2.5 rounded">{sub.note}</div></div>}
          <Button icon={Code2} className="w-full" onClick={() => go({ screen: "ide", focusFile: sub.files[0], focusLines: [6, 11] })}>Open related code</Button>
        </div>
      </div>
    </div>
  );
}

// ─── Screen 2: Task Detail ────────────────────────────────────────────────────
function TaskDetailScreen({ tasks, focusTask, setTaskStatus, setTaskPriority, onToggleSubtask, go }: {
  tasks: Task[]; focusTask?: string;
  setTaskStatus: (id: string, s: TaskStatus) => void;
  setTaskPriority: (id: string, p: Priority) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  go: (n: NavTarget) => void;
}) {
  const task = tasks.find(t => t.id === focusTask) || tasks[0];
  const [expanded, setExpanded] = useState<string | null>(null);
  const [drawer, setDrawer] = useState<Task["subs"][0] | null>(null);
  useEffect(() => { setExpanded(null); }, [task.id]);
  const done = task.subs.filter(s => s.status === "done").length;
  const cc = (c: string) => c === "High" ? "red" : c === "Medium" ? "amber" : "muted";

  return (
    <div className="flex-1 overflow-y-auto p-6 relative">
      <BinaryBg />
      <div className="relative z-10 max-w-[1400px] mx-auto">
        <Crumbs items={["Задачи", task.id]} />
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-3 flex-wrap">
            <Chip label={statusMeta(task.status).label.toUpperCase()} color={statusMeta(task.status).color} dot />
            <Chip label={prioMeta(task.priority).label.toUpperCase()} color={prioMeta(task.priority).color} dot />
            <span className="text-xs font-mono text-[#3d6a3d]">дедлайн: {task.deadline}</span>
            <span className="text-xs font-mono text-[#2a4a2a] ml-auto">{task.id} · {task.mod}</span>
          </div>
          <h1 className={cn("text-2xl font-semibold", task.status === "done" ? "text-[#3d6a3d] line-through" : "text-[#c9d8c5]")}>{task.title}</h1>
          <p className="text-sm text-[#5c7a5c] mt-2 leading-relaxed max-w-2xl">{task.desc}</p>
        </div>

        <div className="grid grid-cols-[1fr_300px] gap-5">
          <div>
            <SLabel>Подзадачи · {done}/{task.subs.length} выполнено</SLabel>
            <div className="h-1.5 bg-[#1a2d1a] rounded-full mb-4 overflow-hidden">
              <div className="h-full bg-[#00e676] rounded-full shadow-[0_0_8px_rgba(0,230,118,0.4)] transition-all" style={{ width: `${(done / task.subs.length) * 100}%` }} />
            </div>
            <div className="space-y-2">
              {task.subs.map(sub => {
                const exp = expanded === sub.id;
                const isDone = sub.status === "done";
                const sm = statusMeta(sub.status);
                return (
                  <Card key={sub.id} className={cn(exp && "border-[#00e676]/22")}>
                    <div className="flex items-center gap-3 p-4">
                      <button
                        onClick={() => onToggleSubtask(task.id, sub.id)}
                        title={isDone ? "Отметить как невыполненную" : "Отметить как выполненную"}
                        className={cn("w-5 h-5 rounded flex items-center justify-center shrink-0 border transition-colors cursor-pointer hover:border-[#00e676]/50", isDone ? "bg-[#00e676]/15 border-[#00e676]/40" : "border-[#1e3e1e]")}>
                        {isDone && <Check size={11} className="text-[#00e676]" />}
                      </button>
                      <button className="flex-1 min-w-0 text-left" onClick={() => setDrawer(sub)}>
                        <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                          <span className="text-xs font-mono text-[#3d6a3d]">{sub.id}</span>
                          <span className={cn("text-sm font-medium", isDone ? "text-[#3d6a3d] line-through" : "text-[#b8ccb8] hover:text-[#00e676] transition-colors")}>{sub.title}</span>
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Chip label={sm.label} color={sm.color} dot />
                          <Chip label={`РИСК: ${sub.risk.toUpperCase()}`} color={cc(sub.risk)} />
                        </div>
                      </button>
                      <button onClick={() => setExpanded(exp ? null : sub.id)} className="text-[#3d6a3d] hover:text-[#7ab87a] shrink-0 p-1">
                        {exp ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                    </div>
                    {exp && (
                      <div className="px-4 pb-4 border-t border-[#1a2d1a] pt-3">
                        {sub.desc && <p className="text-sm text-[#8aaa8a] leading-relaxed mb-3">{sub.desc}</p>}
                        <div className="text-xs font-mono text-[#3d6a3d] mb-2">СВЯЗАННЫЕ ФАЙЛЫ</div>
                        <div className="flex flex-wrap gap-1.5 mb-3">
                          {sub.files.map(f => (
                            <button key={f} onClick={() => go({ screen: "ide", focusFile: f, focusLines: [6, 11] })}
                              className="flex items-center gap-1.5 text-xs font-mono text-[#7ab87a] bg-[#0f1a0f] px-2 py-1.5 rounded border border-[#1e2e1e] hover:border-[#00e676]/30 transition-colors">
                              <FileCode size={11} className="text-[#3d6a3d]" />{f}
                            </button>
                          ))}
                        </div>
                        <button onClick={() => setDrawer(sub)} className="text-xs font-mono text-[#3d6a3d] hover:text-[#00e676] flex items-center gap-1.5 transition-colors">
                          <Eye size={11} />Подробнее о подзадаче
                        </button>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>

            <div className="mt-6">
              <SLabel>Активность задачи</SLabel>
              <div className="space-y-2.5">
                {[
                  { sym: "✓", c: "text-[#00e676]", t: "ST-02 закрыта: хранение push token", time: "2ч" },
                  { sym: "✎", c: "text-[#f59e0b]", t: "Заметка добавлена к NotificationService.kt:8", time: "3ч" },
                  { sym: "◈", c: "text-[#60a5fa]", t: "AI сгенерировал 6 подзадач", time: "1д" },
                  { sym: "+", c: "text-[#a78bfa]", t: "Задача создана", time: "1д" },
                ].map((e, i) => (
                  <div key={i} className="flex items-center gap-3 text-sm">
                    <div className={cn("w-6 h-6 rounded-full bg-[#0f1a0f] border border-[#1a2d1a] flex items-center justify-center shrink-0", e.c)}>{e.sym}</div>
                    <span className="text-[#8aaa8a] flex-1">{e.t}</span>
                    <span className="text-xs font-mono text-[#2a4a2a]">{e.time}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <Card className="p-4 space-y-3">
              <Dropdown label="Статус" value={task.status} options={TASK_STATUS} onChange={(v) => setTaskStatus(task.id, v)} />
              <Dropdown label="Приоритет" value={task.priority} options={PRIORITY} onChange={(v) => setTaskPriority(task.id, v)} />
              <div>
                <SLabel>Дедлайн</SLabel>
                <div className="flex items-center gap-2 px-3 py-2 rounded bg-[#131d13] border border-[#1e3a1e] text-sm text-[#7ab87a]"><Activity size={13} className="text-[#3d6a3d]" />{task.deadline}</div>
              </div>
              <div>
                <SLabel>Исполнитель</SLabel>
                <div className="flex items-center gap-2 px-3 py-2 rounded bg-[#131d13] border border-[#1e3a1e] text-sm text-[#7ab87a]">
                  <div className="w-5 h-5 rounded-full bg-[#00e676]/12 border border-[#00e676]/30 flex items-center justify-center"><User size={11} className="text-[#00e676]" /></div>{task.assignee}
                </div>
              </div>
            </Card>
            <Card className="p-4" glow>
              <div className="flex items-center gap-2 mb-2"><Zap size={13} className="text-[#00e676]" /><span className="text-xs font-mono text-[#00e676] uppercase tracking-widest">AI рекомендации</span></div>
              <p className="text-sm text-[#7a9a7a] leading-relaxed">Наибольший риск — синхронизация токена. Начни с теста edge case для истёкшего refresh token.</p>
            </Card>
            <Card className="p-4">
              <SLabel>Затронутые файлы · {task.files.length}</SLabel>
              {task.files.map(f => (
                <button key={f} onClick={() => go({ screen: "ide", focusFile: f, focusLines: [6, 11] })} className="w-full flex items-center gap-2 text-sm font-mono text-[#5c7a5c] hover:text-[#00e676] py-1 transition-colors text-left">
                  <FileCode size={12} className="text-[#2a4a2a]" />{f}
                </button>
              ))}
            </Card>
          </div>
        </div>
      </div>
      <SubtaskDrawer sub={drawer} onClose={() => setDrawer(null)} go={go} />
    </div>
  );
}

// ─── Screen 3: Architecture ───────────────────────────────────────────────────
const ARCH_FILTERS = [
  { id: "all", label: "Все модули" },
  { id: "tasks", label: "С активными задачами" },
  { id: "risk", label: "High-risk" },
  { id: "notes", label: "С заметками" },
  { id: "changed", label: "Недавно изменённые" },
];

function ArchitectureScreen({ tasks, files, architecture, go }: {
  tasks: Task[]; files: FileInfo[]; architecture: { modules: ModuleInfo[]; edges: ArchitectureEdge[] } | null;
  go: (n: NavTarget) => void;
}) {
  const [sel, setSel] = useState<string | null>(null);
  const [filter, setFilter] = useState("all");

  const modules = architecture?.modules ?? [];
  const edges = architecture?.edges ?? [];

  useEffect(() => {
    setSel(s => (s && modules.some(m => m.name === s)) ? s : (modules[0]?.name ?? null));
  }, [modules]);

  const nodes = useMemo(() => {
    const cx = 290, cy = 180, radius = Math.min(150, 60 + modules.length * 10);
    return modules.map((m, i) => {
      const angle = (i / Math.max(modules.length, 1)) * Math.PI * 2 - Math.PI / 2;
      return { ...m, x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle), r: 26 };
    });
  }, [modules]);

  const selectedModule = modules.find(m => m.name === sel) ?? null;
  const selectedFiles = files.filter(f => f.mod === sel);
  const selectedTasks = tasks.filter(t => t.files.some(f => selectedFiles.some(sf => sf.name === f)));
  const connections = edges.filter(e => e.source === sel || e.target === sel).map(e => e.source === sel ? e.target : e.source);

  const dimmed = (m: ModuleInfo) => {
    if (filter === "tasks") return m.tasks === 0;
    if (filter === "risk") return m.risk !== "high";
    if (filter === "notes") return m.notes === 0;
    if (filter === "changed") return !m.changed;
    return false;
  };

  if (modules.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <GitBranch size={32} className="text-[#1e3a1e] mx-auto mb-3" />
          <p className="text-sm text-[#3d6a3d]">Нет модулей — нажми «Синхр. с IDE», чтобы построить карту.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex overflow-hidden">
      <div className="w-[200px] shrink-0 border-r border-[#1a2d1a] overflow-y-auto p-3">
        <SLabel>Модули</SLabel>
        {modules.map(m => (
          <button key={m.name} onClick={() => setSel(m.name)}
            className={cn("w-full text-left flex items-center gap-2 px-2 py-2 rounded text-sm font-medium transition-colors", sel === m.name ? "bg-[#00e676]/10 text-[#00e676]" : "text-[#5c7a5c] hover:text-[#8aaa8a] hover:bg-[#0a100a]")}>
            <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", m.risk === "high" ? "bg-[#f59e0b]" : "bg-[#2a4a2a]")} />
            <span className="truncate">{m.name}</span>
            <span className="ml-auto text-xs font-mono text-[#2a4a2a] shrink-0">{m.files}</span>
          </button>
        ))}
      </div>

      <div className="flex-1 relative overflow-hidden flex flex-col">
        <div className="flex items-center gap-2 px-4 py-3 border-b border-[#1a2d1a] flex-wrap">
          <Filter size={12} className="text-[#3d6a3d]" />
          {ARCH_FILTERS.map(f => (
            <button key={f.id} onClick={() => setFilter(f.id)}
              className={cn("text-xs font-mono px-2.5 py-1 rounded border transition-colors", filter === f.id ? "bg-[#00e676]/12 text-[#00e676] border-[#00e676]/25" : "text-[#3d6a3d] border-[#1a2d1a] hover:text-[#5c7a5c]")}>{f.label}</button>
          ))}
        </div>
        <div className="flex-1 relative">
          <BinaryBg />
          <div className="relative z-10 w-full h-full flex items-center justify-center">
            <svg width="580" height="370" viewBox="0 0 580 370">
              {edges.map((e, i) => {
                const fn = nodes.find(n => n.name === e.source), tn = nodes.find(n => n.name === e.target);
                if (!fn || !tn) return null;
                const act = e.source === sel || e.target === sel;
                return <line key={i} x1={fn.x} y1={fn.y} x2={tn.x} y2={tn.y} stroke={act ? "#00e676" : "#1e3a1e"} strokeWidth={act ? Math.min(1 + e.weight * 0.5, 3) : 1} strokeOpacity={act ? 0.6 : 0.3} strokeDasharray={act ? "none" : "5,5"} />;
              })}
              {nodes.map(node => {
                const isS = node.name === sel, dim = dimmed(node);
                return (
                  <g key={node.name} onClick={() => setSel(node.name)} style={{ cursor: "pointer", opacity: dim ? 0.25 : 1 }}>
                    {isS && <circle cx={node.x} cy={node.y} r={node.r + 10} fill="none" stroke="#00e676" strokeWidth="1" strokeOpacity="0.2" />}
                    <circle cx={node.x} cy={node.y} r={node.r} fill={isS ? "#00e676" : "#0d150d"} stroke={isS ? "#00e676" : "#1e3a1e"} strokeWidth={isS ? 0 : 1.5} style={isS ? { filter: "drop-shadow(0 0 8px #00e676)" } : undefined} />
                    <text x={node.x} y={node.y} textAnchor="middle" dominantBaseline="middle" fontSize="11" fontFamily="JetBrains Mono,monospace" fill={isS ? "#000" : "#4a6a4a"} fontWeight={isS ? "700" : "400"}>{node.name}</text>
                    {node.risk === "high" && !isS && <circle cx={node.x + node.r - 4} cy={node.y - node.r + 4} r={4} fill="#f59e0b" />}
                  </g>
                );
              })}
            </svg>
            <div className="absolute bottom-3 left-4 flex items-center gap-4 text-xs font-mono text-[#2a4a2a]">
              <span className="flex items-center gap-1.5"><span className="inline-block w-6 h-px bg-[#00e676]/50" />реальные связи из кода</span>
              <span className="flex items-center gap-1.5"><span className="inline-block w-2 h-2 rounded-full bg-[#f59e0b]" />high-risk</span>
            </div>
          </div>
        </div>
      </div>

      <div className="w-[280px] shrink-0 border-l border-[#1a2d1a] overflow-y-auto p-4">
        {selectedModule ? (
          <>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-2.5 h-2.5 rounded-full bg-[#00e676] shadow-[0_0_6px_#00e676]" />
              <span className="text-lg font-semibold text-[#c9d8c5]">{selectedModule.name}</span>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-[#0f1a0f] border border-[#1e2e1e] rounded p-2.5"><div className="text-2xl font-mono font-bold text-[#00e676]">{selectedModule.files}</div><div className="text-xs text-[#3d6a3d]">файлов</div></div>
                <div className="bg-[#0f1a0f] border border-[#1e2e1e] rounded p-2.5"><div className="text-2xl font-mono font-bold text-[#f59e0b]">{selectedModule.tasks}</div><div className="text-xs text-[#3d6a3d]">задач</div></div>
              </div>
              <div>
                <SLabel>Зависит от</SLabel>
                {connections.length ? (
                  <div className="flex flex-wrap gap-1.5">{connections.map(c => <button key={c} onClick={() => setSel(c)} className="text-xs font-mono text-[#5c7a5c] hover:text-[#00e676] bg-[#0f1a0f] border border-[#1e2e1e] px-2 py-1 rounded transition-colors">{c}</button>)}</div>
                ) : <p className="text-xs text-[#3d6a3d]">Связей с другими модулями не обнаружено</p>}
              </div>
              <div>
                <SLabel>Файлы модуля</SLabel>
                {selectedFiles.map(f => (
                  <button key={f.name} onClick={() => go({ screen: "ide", focusFile: f.name })} className="w-full flex items-center gap-2 text-sm font-mono text-[#5c7a5c] hover:text-[#00e676] py-1 transition-colors text-left">
                    <FileCode size={12} className="text-[#2a4a2a] shrink-0" /><span className="truncate">{f.name}</span>
                  </button>
                ))}
              </div>
              {selectedTasks.length > 0 && (
                <div>
                  <SLabel>Активные задачи</SLabel>
                  {selectedTasks.map(t => (
                    <button key={t.id} onClick={() => go({ screen: "tasks", focusTask: t.id })} className="w-full flex items-start gap-1.5 text-sm text-[#7ab87a] hover:text-[#00e676] mb-1.5 text-left transition-colors">
                      <span className="text-[#00e676] shrink-0">▸</span>{t.title}
                    </button>
                  ))}
                </div>
              )}
              {selectedModule.risk === "high" && (
                <div className="bg-[#f59e0b]/6 border border-[#f59e0b]/22 rounded p-3">
                  <div className="flex items-center gap-2 mb-1"><AlertTriangle size={13} className="text-[#f59e0b]" /><span className="text-xs font-mono text-[#f59e0b]">HIGH-RISK DEPENDENCY</span></div>
                  <p className="text-sm text-[#9a8a4a]">Много входящих зависимостей или высокая плотность TODO/FIXME. Рекомендуется рефакторинг.</p>
                </div>
              )}
            </div>
          </>
        ) : <p className="text-sm text-[#3d6a3d]">Выбери модуль</p>}
      </div>
    </div>
  );
}

// ─── Screen 4: IDE View ───────────────────────────────────────────────────────
function IDEScreen({ notes, tasks, files, focusFile, focusLines, onAddNote, onCreateTask, go }: {
  notes: Note[]; tasks: Task[]; files: FileInfo[]; focusFile?: string; focusLines?: number[];
  onAddNote: (file: string, line: number) => void;
  onCreateTask: (file: string, snippet: string, lines: number[]) => void;
  go: (n: NavTarget) => void;
}) {
  const file = focusFile || files[0]?.name || "";
  const fileInfo = files.find(f => f.name === file);
  const [selected, setSelected] = useState<number[]>([]);
  const [openMarker, setOpenMarker] = useState<number | null>(null);
  const [highlight, setHighlight] = useState<number[]>(focusLines || []);
  const [code, setCode] = useState<CodeLine[]>([]);
  const [codeLoading, setCodeLoading] = useState(false);
  // hover-намерение для попапа заметки: небольшая задержка, чтобы успеть перевести курсор с метки на карточку
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showMarker = (n: number) => { if (hoverTimer.current) clearTimeout(hoverTimer.current); setOpenMarker(n); };
  const hideMarker = () => { if (hoverTimer.current) clearTimeout(hoverTimer.current); hoverTimer.current = setTimeout(() => setOpenMarker(null), 140); };
  useEffect(() => () => { if (hoverTimer.current) clearTimeout(hoverTimer.current); }, []);
  useEffect(() => { setHighlight(focusLines || []); if (focusLines?.length) setSelected([]); }, [focusFile, (focusLines || []).join()]);

  useEffect(() => {
    if (!file) { setCode([]); return; }
    let cancelled = false;
    setCodeLoading(true);
    api.getCode(file)
      .then(data => { if (!cancelled) setCode(data.lines); })
      .catch(() => { if (!cancelled) setCode([]); })
      .finally(() => { if (!cancelled) setCodeLoading(false); });
    return () => { cancelled = true; };
  }, [file]);

  const fileNotes = notes.filter(n => n.file === file);
  const relatedTasks = tasks.filter(t => t.files.includes(file));
  const markerLines = new Set(fileNotes.map(n => n.line));

  const clickLine = (n: number, shift: boolean) => {
    setHighlight([]);
    if (shift && selected.length) {
      const a = Math.min(selected[0], n), b = Math.max(selected[0], n);
      setSelected(Array.from({ length: b - a + 1 }, (_, i) => a + i));
    } else {
      setSelected(selected.length === 1 && selected[0] === n ? [] : [n]);
    }
  };

  const snippet = selected.map(n => code.find(c => c.n === n)?.code ?? "").join("\n");
  const menuTop = selected.length ? (selected[selected.length - 1]) * ROW_H + 6 : 0;
  const dirPath = file.includes("/") ? file.slice(0, file.lastIndexOf("/") + 1) : "";

  if (!file) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <Code2 size={32} className="text-[#1e3a1e] mx-auto mb-3" />
          <p className="text-sm text-[#3d6a3d]">Нет файлов — нажми «Синхр. с IDE», чтобы проиндексировать pseudo_ide/.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex overflow-hidden">
      <div className="flex-1 flex flex-col overflow-hidden border-r border-[#1a2d1a]">
        <div className="flex items-center border-b border-[#1a2d1a] shrink-0 bg-[#080c08]">
          <div className="flex items-center gap-2 px-4 py-2.5 border-r border-[#1a2d1a] bg-[#0d150d] border-b-2 border-b-[#00e676]">
            <FileCode size={13} className="text-[#00e676]" /><span className="text-sm font-mono text-[#c9d8c5]">{file}</span>
          </div>
          <div className="px-4 text-xs font-mono text-[#2a4a2a]">{dirPath}</div>
          <span className="ml-auto mr-4 text-xs font-mono text-[#3d6a3d]">Выдели строки → действия</span>
        </div>

        <div className="flex-1 overflow-y-auto relative">
          {codeLoading && <div className="p-4 text-sm text-[#3d6a3d] font-mono">Загружаю код…</div>}
          {!codeLoading && code.length === 0 && <div className="p-4 text-sm text-[#3d6a3d] font-mono">Не удалось загрузить содержимое файла.</div>}
          <div className="relative">
            {code.map(line => {
              const isSel = selected.includes(line.n);
              const isHi = highlight.includes(line.n);
              const hasMarker = markerLines.has(line.n);
              return (
                <div key={line.n} style={{ height: ROW_H }}
                  className={cn("flex items-center group relative cursor-pointer", isSel && "bg-[#00e676]/10", isHi && "bg-[#00e676]/6", !isSel && !isHi && "hover:bg-[#0f1a0f]/50")}
                  onClick={(e) => clickLine(line.n, e.shiftKey)}>
                  <div className="w-10 shrink-0 text-[#1e3a1e] text-right pr-3 text-xs font-mono">{line.n}</div>
                  <div className="w-5 shrink-0 flex items-center justify-center"
                    onMouseEnter={() => hasMarker && showMarker(line.n)}
                    onMouseLeave={() => hasMarker && hideMarker()}>
                    {hasMarker && (
                      <button onClick={(e) => e.stopPropagation()}
                        className="w-2.5 h-2.5 rounded-full bg-[#f59e0b] hover:scale-125 transition-transform" style={{ boxShadow: openMarker === line.n ? "0 0 6px #f59e0b" : undefined }} />
                    )}
                  </div>
                  <div className="flex-1 pr-4 font-mono text-sm">
                    <span className={line.kind === "comment" ? "text-[#3d6a3d]" : "text-[#9abc9a]"}>{line.code || " "}</span>
                  </div>
                  {isHi && <span className="absolute right-3 text-xs font-mono text-[#00e676]">← AI</span>}
                  {hasMarker && openMarker === line.n && (() => {
                    const note = fileNotes.find(n => n.line === line.n)!;
                    const roleChip = noteRoleChip(note);
                    return (
                      <div className="absolute z-30 left-16 top-7 w-80 bg-[#0d1a0d] border border-[#2a5a2a] rounded-lg p-3.5 shadow-2xl cursor-default"
                        onClick={e => e.stopPropagation()}
                        onMouseEnter={() => showMarker(line.n)}
                        onMouseLeave={hideMarker}>
                        <div className="flex items-center gap-2 mb-2">
                          <Chip label={NOTE_TYPE_LABEL[note.type]} color={NOTE_TYPE_COLOR[note.type]} />
                          <Chip label={noteStatusMeta(note.status).label} color={noteStatusMeta(note.status).color} dot />
                        </div>
                        <p className="text-sm text-[#8aaa8a] leading-relaxed mb-2.5">{note.text}</p>
                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                          <span className="text-xs font-mono text-[#7ab87a]">{note.authorHandle || note.author}</span>
                          {roleChip && <Chip label={roleChip.label} color={roleChip.color} dot />}
                          <span className="text-xs font-mono text-[#3d6a3d]">· {note.time}</span>
                        </div>
                        <div className="text-xs font-mono text-[#2a4a2a] mb-2.5">{note.file}:{note.line}</div>
                        <div className="flex gap-3">
                          <button onClick={() => go({ screen: "notes", focusNote: note.id })} className="text-xs font-mono text-[#00e676] flex items-center gap-1 hover:underline"><ArrowRight size={10} />Open in notes</button>
                          {note.tasks[0] && <button onClick={() => go({ screen: "tasks", focusTask: note.tasks[0] })} className="text-xs font-mono text-[#3d6a3d] flex items-center gap-1 hover:underline"><Link2 size={10} />{note.tasks[0]}</button>}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              );
            })}

            {selected.length > 0 && (
              <div className="absolute z-20 left-16 bg-[#0d1a0d] border border-[#00e676]/35 rounded-lg shadow-[0_0_24px_rgba(0,230,118,0.15)] flex items-center p-1 gap-0.5" style={{ top: menuTop }}>
                <span className="text-xs font-mono text-[#3d6a3d] px-2">{selected.length} стр.</span>
                {[
                  { icon: ListChecks, label: "Создать задачу", fn: () => onCreateTask(file, snippet, selected) },
                  { icon: StickyNote, label: "Добавить заметку", fn: () => onAddNote(file, selected[0]) },
                  { icon: Sparkles, label: "Спросить AI", fn: () => go({ screen: "search" }) },
                  { icon: Link2, label: "Связанные файлы", fn: () => go({ screen: "files" }) },
                ].map(a => (
                  <button key={a.label} onClick={a.fn} title={a.label}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium text-[#7a9a7a] hover:text-[#00e676] hover:bg-[#00e676]/8 transition-colors">
                    <a.icon size={13} />{a.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-[#1a2d1a] px-4 py-2 flex items-center gap-4 text-xs font-mono text-[#2a4a2a] shrink-0 bg-[#080c08]">
          <span>{fileInfo?.type || "Файл"} · UTF-8</span>
          <span className="ml-auto">{fileNotes.length} заметок · {relatedTasks.length} задач привязано</span>
        </div>
      </div>

      <div className="w-[330px] shrink-0 overflow-y-auto p-4 space-y-4">
        <div className="flex items-center gap-2"><Zap size={14} className="text-[#00e676]" /><span className="text-base font-semibold text-[#c9d8c5]">AI Planner</span></div>
        <Card className="p-4" glow>
          <div className="flex items-center gap-2 mb-2"><div className="w-2 h-2 rounded-full bg-[#00e676] shadow-[0_0_6px_#00e676]" /><span className="text-xs font-mono text-[#00e676] uppercase tracking-widest">Назначение файла</span></div>
          <p className="text-sm text-[#7a9a7a] leading-relaxed">{fileInfo?.purpose || "Синхронизируй кодовую базу, чтобы AI проанализировал файл."}</p>
          {!!fileInfo?.symbols.length && <p className="text-xs font-mono text-[#3d6a3d] mt-2">Символы: {fileInfo.symbols.slice(0, 6).join(", ")}</p>}
        </Card>
        <div>
          <SLabel>Связанные задачи · {relatedTasks.length}</SLabel>
          {relatedTasks.length ? relatedTasks.map(t => {
            const sm = statusMeta(t.status);
            return (
              <Card key={t.id} className="p-3 mb-2" onClick={() => go({ screen: "tasks", focusTask: t.id })}>
                <div className="flex items-center gap-2 mb-1"><span className="text-xs font-mono text-[#3d6a3d]">{t.id}</span><Chip label={sm.label.toUpperCase()} color={sm.color} dot /></div>
                <div className="text-sm text-[#8aaa8a]">{t.title}</div>
              </Card>
            );
          }) : <p className="text-sm text-[#3d6a3d]">Нет задач, привязанных к файлу</p>}
        </div>
        <div>
          <SLabel>Заметки к файлу · {fileNotes.length}</SLabel>
          <div className="space-y-2">
            {fileNotes.length ? fileNotes.map(n => (
              <button key={n.id} onClick={() => go({ screen: "notes", focusNote: n.id })} className="w-full flex items-start gap-2 bg-[#0f1a0f] border border-[#1e2e1e] rounded p-2.5 hover:border-[#00e676]/25 transition-colors text-left">
                <span className="font-mono text-xs text-[#f59e0b] shrink-0 mt-0.5">:{n.line}</span>
                <span className="text-sm text-[#6a8a6a]">{n.text}</span>
              </button>
            )) : <p className="text-sm text-[#3d6a3d]">Нет заметок к файлу</p>}
          </div>
          <button onClick={() => onAddNote(file, selected[0] || 0)}
            className="mt-2 w-full flex items-center justify-center gap-2 py-2.5 border border-dashed border-[#1e3a1e] rounded text-sm font-medium text-[#3d6a3d] hover:text-[#00e676] hover:border-[#00e676]/30 transition-colors">
            <Plus size={12} />Добавить заметку
          </button>
        </div>
        <Button variant="primary" icon={Search} className="w-full" onClick={() => go({ screen: "search" })}>Найти похожие участки</Button>
      </div>
    </div>
  );
}

// ─── Screen 5: AI Search ──────────────────────────────────────────────────────
function SearchScreen({ go }: { go: (n: NavTarget) => void }) {
  const [q, setQ] = useState("Where is token validation checked?");
  const [phase, setPhase] = useState<"idle" | "loading" | "results" | "error">("idle");
  const [result, setResult] = useState<AISearchResponse | null>(null);
  const [error, setError] = useState("");

  const run = async (query: string = q) => {
    if (!query.trim()) return;
    setPhase("loading");
    try {
      const data = await api.aiSearch(query.trim());
      setResult(data);
      setPhase("results");
    } catch (e) {
      setError(e instanceof Error ? e.message : "AI недоступен");
      setPhase("error");
    }
  };

  const openItem = (item: AISearchResponse["items"][number]) => {
    if (item.type === "file") go({ screen: "ide", focusFile: item.id });
    else if (item.type === "task") go({ screen: "tasks", focusTask: item.id });
    else go({ screen: "notes", focusNote: item.id });
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 relative">
      <BinaryBg />
      <div className="relative z-10 max-w-[900px] mx-auto">
        <div className="mb-5"><h2 className="text-2xl font-semibold text-[#c9d8c5] mb-1">AI-поиск по коду</h2><p className="text-sm font-mono text-[#3d6a3d]">Запросы на естественном языке</p></div>
        <div className="mb-6">
          <div className="flex items-center gap-3 bg-[#0d150d] border border-[#00e676]/22 rounded-lg px-4 py-3.5 focus-within:border-[#00e676]/45 transition-colors shadow-[0_0_24px_rgba(0,230,118,0.04)]">
            <Search size={17} className="text-[#00e676] shrink-0" />
            <input value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === "Enter" && run()}
              className="flex-1 bg-transparent text-base text-[#c9d8c5] placeholder-[#3d6a3d] outline-none font-mono" placeholder="Где проверяется токен?" />
            <Button size="sm" onClick={() => run()}>Найти</Button>
          </div>
          <div className="flex gap-2 mt-2.5 flex-wrap">
            {["Where is token validation checked?", "Где создаётся встреча?", "Какие файлы отвечают за уведомления?"].map(sq => (
              <button key={sq} onClick={() => { setQ(sq); run(sq); }} className="text-xs font-mono text-[#3d6a3d] hover:text-[#7ab87a] bg-[#0f1a0f] border border-[#1e2e1e] px-2.5 py-1 rounded transition-colors">{sq}</button>
            ))}
          </div>
        </div>

        {phase === "loading" && (
          <Card className="p-5 flex items-center gap-3">
            <Loader2 size={16} className="animate-spin text-[#00e676]" />
            <span className="text-sm font-mono text-[#9abc9a]">Семантический поиск по кодовой базе…</span>
          </Card>
        )}

        {phase === "error" && (
          <Card className="p-4 flex items-start gap-2.5">
            <AlertTriangle size={15} className="text-[#ef4444] shrink-0 mt-0.5" />
            <span className="text-sm text-[#c9d8c5]">{error}</span>
          </Card>
        )}

        {phase === "results" && result && (
          <div className="space-y-5">
            <Card className="p-4" glow>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-2 h-2 rounded-full bg-[#00e676] shadow-[0_0_6px_#00e676]" />
                <span className="text-xs font-mono text-[#00e676] uppercase tracking-widest">AI Ответ</span>
                <span className="ml-auto text-xs font-mono text-[#3d6a3d]">
                  {result.source === "fallback" ? "fallback-поиск, AI недоступен" : `AI нашёл ${result.items.length} мест`}
                </span>
              </div>
              <p className="text-base text-[#7a9a7a] leading-relaxed">{result.answer || "Ничего не найдено."}</p>
            </Card>
            <div>
              <SLabel>Найденные элементы · {result.items.length}</SLabel>
              <div className="space-y-3">
                {result.items.map(item => (
                  <Card key={`${item.type}-${item.id}`} className="overflow-hidden">
                    <div className="p-3 flex items-center justify-between border-b border-[#1a2d1a]">
                      <div className="flex items-center gap-2">
                        <FileCode size={13} className="text-[#00e676]" />
                        <Chip label={item.type} color="green" />
                        <span className="text-sm font-mono text-[#7ab87a]">{item.title}</span>
                      </div>
                      <button onClick={() => openItem(item)} className="text-xs font-mono text-[#00e676] flex items-center gap-1.5 hover:underline">
                        <ArrowRight size={11} />Открыть
                      </button>
                    </div>
                    <div className="p-3 bg-[#080c08] text-sm text-[#8aaa8a] leading-6">{item.reason || item.meta}</div>
                  </Card>
                ))}
                {result.items.length === 0 && (
                  <div className="text-sm text-[#3d6a3d] px-1">Совпадений не найдено.</div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}


// ─── Screen 6: Notes ──────────────────────────────────────────────────────────
function NotesScreen({ notes, focusNote, onNewNote, setNoteStatus, go }: {
  notes: Note[]; focusNote?: string; onNewNote: () => void;
  setNoteStatus: (id: string, s: Note["status"]) => void; go: (n: NavTarget) => void;
}) {
  const [sel, setSel] = useState(focusNote || notes[0]?.id);
  const [modFlt, setModFlt] = useState("all");
  const [statusFlt, setStatusFlt] = useState("all");
  const [query, setQuery] = useState("");
  useEffect(() => { if (focusNote) setSel(focusNote); }, [focusNote]);

  const list = notes.filter(n =>
    (modFlt === "all" || n.mod.toLowerCase() === modFlt) &&
    (statusFlt === "all" || n.status === statusFlt) &&
    (query === "" || n.text.toLowerCase().includes(query.toLowerCase()) || n.file.toLowerCase().includes(query.toLowerCase()))
  );
  const note = notes.find(n => n.id === sel);
  const taskNames: Record<string, string> = { "T-001": "Добавить уведомления", "T-007": "Переделать авторизацию", "T-012": "Исправить логику оплаты" };

  return (
    <div className="flex-1 flex overflow-hidden">
      <div className="w-[360px] shrink-0 border-r border-[#1a2d1a] flex flex-col">
        <div className="p-4 border-b border-[#1a2d1a] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-base font-semibold text-[#c9d8c5]">Заметки <span className="text-sm text-[#3d6a3d] font-normal">({notes.length})</span></span>
            <Button size="sm" icon={Plus} onClick={onNewNote}>Новая</Button>
          </div>
          <div className="flex items-center gap-2 bg-[#131d13] border border-[#1e3a1e] rounded px-2.5 py-1.5 focus-within:border-[#00e676]/40">
            <Search size={13} className="text-[#3d6a3d]" />
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Поиск по заметкам…" className="flex-1 bg-transparent text-sm text-[#c9d8c5] placeholder-[#3d6a3d] outline-none" />
          </div>
          <div className="flex flex-wrap gap-1">
            {["all", "auth", "notifications", "payments", "meetings"].map(f => (
              <button key={f} onClick={() => setModFlt(f)} className={cn("text-xs font-mono px-2 py-1 rounded border transition-colors", modFlt === f ? "bg-[#00e676]/12 text-[#00e676] border-[#00e676]/22" : "text-[#3d6a3d] border-[#1a2d1a] hover:text-[#5c7a5c]")}>{f === "all" ? "Все модули" : f}</button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1">
            <button onClick={() => setStatusFlt("all")} className={cn("text-xs font-mono px-2 py-1 rounded border transition-colors", statusFlt === "all" ? "bg-[#00e676]/12 text-[#00e676] border-[#00e676]/22" : "text-[#3d6a3d] border-[#1a2d1a] hover:text-[#5c7a5c]")}>Любой статус</button>
            {NOTE_STATUS.map(s => (
              <button key={s.value} onClick={() => setStatusFlt(s.value)} className={cn("text-xs font-mono px-2 py-1 rounded border transition-colors", statusFlt === s.value ? "bg-[#00e676]/12 text-[#00e676] border-[#00e676]/22" : "text-[#3d6a3d] border-[#1a2d1a] hover:text-[#5c7a5c]")}>{s.label}</button>
            ))}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {list.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-center px-6"><StickyNote size={32} className="text-[#1e3a1e] mb-3" /><p className="text-sm text-[#3d6a3d]">Заметок не найдено</p></div>
          ) : list.map(n => (
            <button key={n.id} onClick={() => setSel(n.id)} className={cn("w-full text-left p-4 border-b border-[#1a2d1a] transition-colors", sel === n.id ? "bg-[#0f1a0f] border-l-2 border-l-[#00e676]" : "hover:bg-[#0a100a]")}>
              <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                <Chip label={NOTE_TYPE_LABEL[n.type]} color={NOTE_TYPE_COLOR[n.type]} />
                <Chip label={noteStatusMeta(n.status).label} color={noteStatusMeta(n.status).color} dot />
                <span className="text-xs font-mono text-[#2a4a2a] ml-auto">{n.time}</span>
              </div>
              <div className="text-xs font-mono text-[#4a6a4a] mb-1">{n.file}:{n.line}</div>
              <div className="text-sm text-[#6a8a6a] leading-relaxed line-clamp-2 mb-2">{n.text}</div>
              {(n.authorHandle || n.author) && (() => {
                const rc = noteRoleChip(n);
                return (
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-mono text-[#3d6a3d]">{n.authorHandle || n.author}</span>
                    {rc && <Chip label={rc.label} color={rc.color} dot />}
                  </div>
                );
              })()}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 relative">
        <BinaryBg />
        <div className="relative z-10 max-w-[600px]">
          {note ? (
            <>
              {(() => {
                const rc = noteRoleChip(note);
                const handle = note.authorHandle || note.author;
                return (
                  <>
                    <div className="flex items-center gap-2 mb-4 flex-wrap">
                      <span className="text-xs font-mono text-[#2a4a2a]">{note.id}</span>
                      <Chip label={NOTE_TYPE_LABEL[note.type]} color={NOTE_TYPE_COLOR[note.type]} />
                      <div className="ml-auto flex items-center gap-2">
                        <span className="text-xs font-mono text-[#7ab87a]">{handle}</span>
                        {rc && <Chip label={rc.label} color={rc.color} dot />}
                        <span className="text-xs font-mono text-[#3d6a3d]">· {note.time}</span>
                      </div>
                    </div>
                    {handle && (
                      <Card className="p-4 mb-4 flex items-center gap-3" glow>
                        <div className="w-9 h-9 rounded-full bg-[#00e676]/12 border border-[#00e676]/30 flex items-center justify-center text-[#00e676] text-sm font-bold shrink-0">
                          {(note.author || handle).replace("@", "").charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm text-[#c9d8c5]">Правку оставил <span className="text-[#00e676]">{handle}</span></div>
                          <div className="flex items-center gap-2 mt-1">
                            {rc && <Chip label={rc.label} color={rc.color} dot />}
                            <span className="text-xs font-mono text-[#3d6a3d]">{note.time}</span>
                          </div>
                        </div>
                      </Card>
                    )}
                  </>
                );
              })()}
              <Card className="p-5 mb-4">
                <div className="flex items-center justify-between mb-3 gap-3">
                  <SLabel className="mb-0">Расположение в коде</SLabel>
                  <div className="w-44"><Dropdown value={note.status} options={NOTE_STATUS} onChange={(v) => setNoteStatus(note.id, v)} /></div>
                </div>
                <div className="flex items-center gap-2 font-mono mb-3">
                  <FileCode size={16} className="text-[#00e676]" /><span className="text-base text-[#7ab87a]">{note.file}</span><span className="text-[#3d6a3d]">:</span><span className="text-[#00e676] font-bold text-lg">{note.line}</span><span className="ml-auto text-sm text-[#3d6a3d]">{note.mod}</span>
                </div>
                <div className="bg-[#080c08] rounded border border-[#1a2d1a] p-3 font-mono text-sm leading-6">
                  <div className="text-[#4a6a4a]">{note.line - 1}  …</div>
                  <div className="text-[#7ab87a] bg-[#00e676]/5 rounded px-1">{note.line}  // This note is attached to line {note.line}</div>
                  <div className="text-[#4a6a4a]">{note.line + 1}  …</div>
                </div>
                <div className="mt-3"><Button size="sm" variant="secondary" icon={Code2} onClick={() => go({ screen: "ide", focusFile: note.file, focusLines: [note.line] })}>Open exact place in code</Button></div>
              </Card>
              <Card className="p-5 mb-4"><SLabel>Заметка</SLabel><p className="text-base text-[#8aaa8a] leading-relaxed">{note.text}</p></Card>
              {note.tasks.length > 0 && (
                <Card className="p-5"><SLabel>Связанные задачи</SLabel>{note.tasks.map(t => (
                  <button key={t} onClick={() => go({ screen: "tasks", focusTask: t })} className="flex items-center gap-2 text-sm hover:text-[#00e676] transition-colors"><span className="font-mono text-[#3d6a3d]">{t}</span><ChevronRight size={12} className="text-[#2a4a2a]" /><span className="text-[#5c7a5c]">{taskNames[t]}</span></button>
                ))}</Card>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center justify-center h-64"><StickyNote size={40} className="text-[#1e3a1e] mb-3" /><p className="text-sm text-[#3d6a3d]">Выбери заметку слева</p></div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Screen 7: Files ──────────────────────────────────────────────────────────
type SortKey = "name" | "tasks" | "notes" | "risk";
function FilesScreen({ files, go }: { files: FileInfo[]; go: (n: NavTarget) => void }) {
  const [sel, setSel] = useState<string | null>(null);
  const [modFlt, setModFlt] = useState("all");
  const [sort, setSort] = useState<SortKey>("risk");
  const riskRank: Record<string, number> = { High: 3, Medium: 2, Low: 1 };

  useEffect(() => {
    if (files.length && (!sel || !files.some(f => f.name === sel))) setSel(files[0].name);
  }, [files, sel]);

  const rows = useMemo(() => {
    const r = files.filter(f => modFlt === "all" || f.mod === modFlt);
    return [...r].sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "tasks") return b.tasks - a.tasks;
      if (sort === "notes") return b.notes - a.notes;
      return riskRank[b.risk] - riskRank[a.risk];
    });
  }, [files, modFlt, sort]);

  const file = files.find(f => f.name === sel) ?? files[0];
  const cc = (c: string) => c === "High" ? "red" : c === "Medium" ? "amber" : "muted";
  const mods = ["all", ...Array.from(new Set(files.map(f => f.mod)))];

  if (files.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <FileCode size={32} className="text-[#1e3a1e] mx-auto mb-3" />
          <p className="text-sm text-[#3d6a3d]">Файлов пока нет. Нажми «Синхр. с IDE», чтобы проиндексировать pseudo_ide/.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex overflow-hidden">
      <div className="flex-1 overflow-y-auto">
        <div className="p-4 border-b border-[#1a2d1a] sticky top-0 bg-[#080c08] z-10 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-base font-semibold text-[#c9d8c5]">Файлы проекта</span>
            <div className="flex items-center gap-1.5 text-xs font-mono text-[#3d6a3d]"><Filter size={12} />{rows.length} файлов</div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {mods.map(m => (
              <button key={m} onClick={() => setModFlt(m)} className={cn("text-xs font-mono px-2 py-1 rounded border transition-colors", modFlt === m ? "bg-[#00e676]/12 text-[#00e676] border-[#00e676]/22" : "text-[#3d6a3d] border-[#1a2d1a] hover:text-[#5c7a5c]")}>{m === "all" ? "Все" : m}</button>
            ))}
            <div className="ml-auto flex items-center gap-1.5 text-xs font-mono text-[#3d6a3d]">
              сортировка:
              {([["risk", "риск"], ["tasks", "задачи"], ["notes", "заметки"], ["name", "имя"]] as [SortKey, string][]).map(([k, l]) => (
                <button key={k} onClick={() => setSort(k)} className={cn("px-2 py-1 rounded border transition-colors", sort === k ? "bg-[#00e676]/12 text-[#00e676] border-[#00e676]/22" : "border-[#1a2d1a] hover:text-[#5c7a5c]")}>{l}</button>
              ))}
            </div>
          </div>
        </div>
        <table className="w-full">
          <thead><tr className="border-b border-[#1a2d1a]">{["Файл", "Модуль", "Тип", "Задачи", "Заметки", "Обновлён", "Риск"].map(h => <th key={h} className="text-left px-4 py-2.5 text-xs font-mono text-[#3d6a3d] font-normal">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map(f => (
              <tr key={f.name} onClick={() => setSel(f.name)} className={cn("border-b border-[#0f1a0f] cursor-pointer transition-colors", sel === f.name ? "bg-[#0f1a0f]" : "hover:bg-[#0a100a]")}>
                <td className="px-4 py-3"><div className={cn("flex items-center gap-2 font-mono text-sm", sel === f.name ? "text-[#00e676]" : "text-[#7ab87a]")}><FileCode size={13} className={sel === f.name ? "text-[#00e676]" : "text-[#3d6a3d]"} />{f.name}</div></td>
                <td className="px-4 py-3 font-mono text-sm text-[#4a6a4a]">{f.mod}</td>
                <td className="px-4 py-3"><Chip label={f.type} color="muted" /></td>
                <td className="px-4 py-3 font-mono text-sm text-center"><span className={f.tasks > 2 ? "text-[#f59e0b]" : "text-[#4a6a4a]"}>{f.tasks}</span></td>
                <td className="px-4 py-3 font-mono text-sm text-center text-[#4a6a4a]">{f.notes}</td>
                <td className="px-4 py-3 font-mono text-sm text-[#3d6a3d]">{f.up}</td>
                <td className="px-4 py-3"><Chip label={f.risk.toUpperCase()} color={cc(f.risk)} dot /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="w-[300px] shrink-0 border-l border-[#1a2d1a] overflow-y-auto p-4">
        <div className="flex items-center gap-2 mb-4"><FileCode size={16} className="text-[#00e676]" /><span className="text-sm font-mono font-semibold text-[#c9d8c5] break-all">{file.name}</span></div>
        <p className="text-sm text-[#5c7a5c] leading-relaxed mb-4">{file.purpose}</p>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {[["Модуль", file.mod], ["Тип", file.type], ["Задачи", String(file.tasks)], ["Заметки", String(file.notes)]].map(([l, v]) => (
              <div key={l} className="bg-[#0f1a0f] border border-[#1e2e1e] rounded p-2.5"><div className="text-xs font-mono text-[#3d6a3d] mb-1">{l.toUpperCase()}</div><div className="text-sm text-[#8aaa8a]">{v}</div></div>
            ))}
          </div>
          <div><SLabel>Risk score</SLabel><Chip label={file.risk.toUpperCase()} color={cc(file.risk)} dot /><p className="text-sm text-[#4a6a4a] mt-2 leading-relaxed">{file.risk === "High" ? "Часто используется другими модулями. Изменения рискованны." : file.risk === "Medium" ? "Умеренная связность." : "Низкая связность, безопасно менять."}</p></div>
          <div><SLabel>Классы / функции</SLabel>{file.symbols.map(s => <div key={s} className="font-mono text-sm text-[#7ab87a] py-0.5">{s}</div>)}</div>
          <div><SLabel>Используется в</SLabel>{file.usedIn.map(f => <div key={f} className="flex items-center gap-1.5 font-mono text-sm text-[#4a6a4a] hover:text-[#7ab87a] cursor-pointer py-0.5"><ChevronRight size={12} />{f}</div>)}</div>
          <Button icon={Code2} className="w-full" onClick={() => go({ screen: "ide", focusFile: file.name, focusLines: [6, 11] })}>Open in code</Button>
        </div>
      </div>
    </div>
  );
}

// ─── Screen 8: Timeline ───────────────────────────────────────────────────────
function activityCategory(eventType: string): string {
  if (eventType === "project.synced") return "ai";
  if (eventType.startsWith("note.")) return "note";
  if (eventType.endsWith(".created")) return "created";
  if (eventType.endsWith(".deleted")) return "file";
  return "done";
}

function activityNav(log: ActivityLogEntry): NavTarget {
  if (log.entity_type === "task") return { screen: "tasks", focusTask: log.entity_public_id };
  if (log.entity_type === "subtask") return { screen: "tasks" };
  if (log.entity_type === "note") return { screen: "notes", focusNote: log.entity_public_id };
  if (log.entity_type === "project") return { screen: "dashboard" };
  return { screen: "timeline" };
}

function TimelineScreen({ go }: { go: (n: NavTarget) => void }) {
  const [logs, setLogs] = useState<ActivityLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.listActivity().then(setLogs).catch(() => setLogs([])).finally(() => setLoading(false));
  }, []);

  const ib = (t: string) => (({ done: "bg-[#00e676]/10 border-[#00e676]/22", note: "bg-[#f59e0b]/10 border-[#f59e0b]/22", ai: "bg-[#3b82f6]/10 border-[#3b82f6]/22", created: "bg-[#8b5cf6]/10 border-[#8b5cf6]/22", file: "bg-[#1a2d1a] border-[#1a2d1a]" }) as Record<string, string>)[t];
  const ic = (t: string) => (({ done: "text-[#00e676]", note: "text-[#f59e0b]", ai: "text-[#60a5fa]", created: "text-[#a78bfa]", file: "text-[#5c7a5c]" }) as Record<string, string>)[t];
  const sym = (t: string) => (({ done: "✓", note: "✎", ai: "◈", created: "+", file: "▸" }) as Record<string, string>)[t];

  const dayLabel = (iso: string) => {
    const d = new Date(iso);
    const today = new Date();
    const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
    const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
    const dateStr = d.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
    if (sameDay(d, today)) return `Сегодня, ${dateStr}`;
    if (sameDay(d, yesterday)) return `Вчера, ${dateStr}`;
    return dateStr;
  };

  const days = useMemo(() => {
    const groups = new Map<string, ActivityLogEntry[]>();
    for (const log of logs) {
      const label = dayLabel(log.created_at);
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label)!.push(log);
    }
    return Array.from(groups.entries());
  }, [logs]);

  const stats = [
    { l: "Событий всего", v: logs.length, c: "text-[#a78bfa]" },
    { l: "Задач создано", v: logs.filter(l => l.event_type === "task.created").length, c: "text-[#00e676]" },
    { l: "Заметок добавлено", v: logs.filter(l => l.event_type === "note.created").length, c: "text-[#f59e0b]" },
    { l: "Синхронизаций с IDE", v: logs.filter(l => l.event_type === "project.synced").length, c: "text-[#60a5fa]" },
  ];

  return (
    <div className="flex-1 overflow-y-auto p-6 relative">
      <BinaryBg />
      <div className="relative z-10 max-w-[800px] mx-auto">
        <h2 className="text-2xl font-semibold text-[#c9d8c5] mb-1">Активность</h2>
        <p className="text-sm font-mono text-[#3d6a3d] mb-6">История проекта · нажми элемент, чтобы открыть</p>
        <div className="grid grid-cols-4 gap-3 mb-8">
          {stats.map(s => (
            <Card key={s.l} className="p-4 text-center"><div className={cn("text-2xl font-mono font-bold", s.c)}>{s.v}</div><div className="text-sm text-[#3d6a3d] mt-1.5">{s.l}</div></Card>
          ))}
        </div>
        {loading && <p className="text-sm text-[#3d6a3d]">Загружаю активность…</p>}
        {!loading && days.length === 0 && <p className="text-sm text-[#3d6a3d]">Пока нет активности — создай задачу или заметку.</p>}
        {days.map(([label, events]) => (
          <div key={label} className="mb-8">
            <div className="flex items-center gap-3 text-xs font-mono text-[#3d6a3d] mb-4">{label}<div className="flex-1 h-px bg-[#1a2d1a]" /></div>
            <div className="space-y-3">
              {events.map(ev => {
                const cat = activityCategory(ev.event_type);
                const time = new Date(ev.created_at).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
                return (
                  <button key={ev.id} onClick={() => go(activityNav(ev))} className="w-full flex items-start gap-3 text-left group">
                    <div className="text-xs font-mono text-[#2a4a2a] w-12 shrink-0 mt-2">{time}</div>
                    <div className={cn("w-8 h-8 rounded-full border flex items-center justify-center shrink-0 text-base", ib(cat), ic(cat))}>{sym(cat)}</div>
                    <div className="flex-1 bg-[#0d150d] border border-[#1a2d1a] rounded p-3 group-hover:border-[#00e676]/25 transition-colors flex items-center gap-2">
                      <span className="text-sm text-[#8aaa8a] flex-1">{ev.message}{ev.actor_username ? ` · ${ev.actor_username}` : ""}</span>
                      <ChevronRight size={13} className="text-[#2a4a2a] group-hover:text-[#00e676] transition-colors" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Screen 9: Onboarding ─────────────────────────────────────────────────────
const OSTEPS = [
  { title: "Подключите IDE", desc: "Установите плагин AI Planner для VS Code или JetBrains.", action: "Скачать плагин" },
  { title: "Выберите проект", desc: "Укажите корневую директорию. Поддержка Gradle, Maven, npm.", action: "Выбрать директорию" },
  { title: "Индексация кода", desc: "AI анализирует структуру кода и строит карту зависимостей.", action: "Начать индексацию" },
  { title: "Карта архитектуры", desc: "AI построит граф модулей и найдёт high-risk зависимости.", action: "Построить карту" },
  { title: "Первая AI-задача", desc: "AI разобьёт большую задачу на подзадачи и привяжет к файлам.", action: "Создать задачу" },
  { title: "Начать работу", desc: "Всё готово. Переходим к дашборду проекта.", action: "Перейти к Dashboard" },
];
const INDEX_STAGES = ["Сканирую pseudo_ide/…", "Определяю модули…", "Считаю риски и символы…", "Готово к планированию."];

function OnboardingScreen({ go, onSync }: { go: (n: NavTarget) => void; onSync?: () => Promise<{ filesIndexed: number; modulesCount: number; highRiskFiles: number }> }) {
  const [step, setStep] = useState(2);
  const [indexing, setIndexing] = useState(false);
  const [istage, setIstage] = useState(0);
  const [indexed, setIndexed] = useState(false);
  const [result, setResult] = useState<{ filesIndexed: number; modulesCount: number; highRiskFiles: number } | null>(null);

  useEffect(() => {
    if (!indexing || !onSync) return;
    if (istage < INDEX_STAGES.length - 1) { const t = setTimeout(() => setIstage(s => s + 1), 500); return () => clearTimeout(t); }
  }, [indexing, istage, onSync]);

  const next = async () => {
    if (step === 2 && !indexed) {
      setIndexing(true);
      setIstage(0);
      if (onSync) {
        try {
          const r = await onSync();
          setResult(r);
        } catch {
          setResult(null);
        }
      } else {
        await new Promise(resolve => setTimeout(resolve, INDEX_STAGES.length * 500));
      }
      setIndexing(false);
      setIndexed(true);
      return;
    }
    if (step < OSTEPS.length - 1) setStep(step + 1); else go({ screen: "dashboard" });
  };

  return (
    <div className="flex-1 overflow-y-auto flex items-center justify-center p-6 relative">
      <BinaryBg />
      <div className="relative z-10 w-full max-w-[600px]">
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-xl bg-[#00e676]/10 border border-[#00e676]/30 flex items-center justify-center mx-auto mb-4"><Zap size={26} className="text-[#00e676]" /></div>
          <h1 className="text-2xl font-semibold text-[#c9d8c5]">Добро пожаловать в AI Planner</h1>
          <p className="text-base text-[#4a6a4a] mt-2">Настройте рабочее пространство за несколько шагов</p>
        </div>
        <div className="flex items-center mb-8">
          {OSTEPS.map((s, i) => {
            const isDone = i < step || (i === 2 && indexed);
            return (
              <div key={i} className="flex items-center flex-1">
                <button onClick={() => i <= step && setStep(i)} className={cn("w-8 h-8 rounded-full flex items-center justify-center text-sm font-mono shrink-0 border transition-all", isDone ? "bg-[#00e676]/15 border-[#00e676]/40 text-[#00e676]" : i === step ? "bg-[#00e676]/8 border-[#00e676]/28 text-[#00e676] shadow-[0_0_10px_rgba(0,230,118,0.2)]" : "border-[#1e3e1e] text-[#2a4a2a]")}>
                  {isDone ? <Check size={13} /> : i + 1}
                </button>
                {i < OSTEPS.length - 1 && <div className={cn("flex-1 h-px mx-1", isDone ? "bg-[#00e676]/28" : "bg-[#1a2d1a]")} />}
              </div>
            );
          })}
        </div>
        <Card className="p-6 mb-4" glow>
          <div className="text-xs font-mono text-[#3d6a3d] mb-2">ШАГ {step + 1} / {OSTEPS.length}</div>
          <h2 className="text-xl font-semibold text-[#c9d8c5] mb-3">{OSTEPS[step].title}</h2>
          <p className="text-base text-[#6a8a6a] leading-relaxed mb-5">{OSTEPS[step].desc}</p>

          {step === 2 && (indexing || indexed) && (
            <div className="mb-5 space-y-2.5">
              {INDEX_STAGES.map((s, i) => {
                const active = indexed || i <= istage;
                return (
                  <div key={s} className="flex items-center gap-3">
                    <div className="w-5 h-5 flex items-center justify-center">{(indexed || i < istage) ? <Check size={14} className="text-[#00e676]" /> : i === istage ? <Loader2 size={14} className="animate-spin text-[#00e676]" /> : <div className="w-2 h-2 rounded-full bg-[#1e3a1e]" />}</div>
                    <span className={cn("text-sm font-mono", active ? "text-[#9abc9a]" : "text-[#3d6a3d]")}>{s}</span>
                  </div>
                );
              })}
              {indexed && result && (
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {[{ v: String(result.modulesCount), l: "Модулей" }, { v: String(result.highRiskFiles), l: "High-risk" }, { v: String(result.filesIndexed), l: "Файлов" }].map(i => (
                    <div key={i.l} className="bg-[#0f1a0f] border border-[#1e2e1e] rounded p-2.5 text-center"><div className="text-lg font-mono font-bold text-[#00e676]">{i.v}</div><div className="text-xs text-[#3d6a3d]">{i.l}</div></div>
                  ))}
                </div>
              )}
              {indexed && !result && (
                <p className="text-xs font-mono text-[#3d6a3d] mt-2">Войди в аккаунт и нажми «Синхр. с IDE» на дашборде, чтобы увидеть реальные цифры.</p>
              )}
            </div>
          )}

          <div className="flex items-center gap-3">
            <Button onClick={next} loading={indexing} icon={step === OSTEPS.length - 1 ? ArrowRight : undefined}>
              {step === 2 && !indexed ? "Начать индексацию" : OSTEPS[step].action}
            </Button>
            {step > 0 && !indexing && <Button variant="ghost" onClick={() => setStep(step - 1)}>← Назад</Button>}
            {step < OSTEPS.length - 1 && <button onClick={() => go({ screen: "dashboard" })} className="ml-auto text-xs font-mono text-[#2a4a2a] hover:text-[#3d6a3d]">Пропустить</button>}
          </div>
        </Card>
      </div>
    </div>
  );
}

// ─── Root ─────────────────────────────────────────────────────────────────────
function AppInner() {
  const toast = useToast();
  const [nav, setNav] = useState<NavTarget>({ screen: "dashboard" });
  const [tasks, setTasks] = useState<Task[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [modules, setModules] = useState<ModuleInfo[]>([]);
  const [files, setFiles] = useState<FileInfo[]>([]);
  const [architecture, setArchitecture] = useState<{ modules: ModuleInfo[]; edges: ArchitectureEdge[] } | null>(null);
  const [dashboard, setDashboard] = useState<{ stats: DashboardStats; lastSyncedAt: string | null } | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [palette, setPalette] = useState(false);
  const [settings, setSettings] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [newTask, setNewTask] = useState(false);
  const [noteComposer, setNoteComposer] = useState<{ open: boolean; file?: string; line?: number }>({ open: false });
  const [fromCode, setFromCode] = useState<{ open: boolean; file: string; snippet: string; lines: number[] }>({ open: false, file: "", snippet: "", lines: [] });
  const [authOpen, setAuthOpen] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const go = (t: NavTarget) => setNav(t);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette(p => !p); }
    };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, []);

  useEffect(() => {
    const restoreSession = async () => {
      if (!api.getToken()) return;
      try {
        const currentUser = await api.me();
        setUser(currentUser);
      } catch {
        api.clearToken();
        setUser(null);
      }
    };
    restoreSession();
  }, []);

  const loadBootstrap = async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const [data, arch] = await Promise.all([api.bootstrap(), api.getArchitecture()]);
      setTasks(data.tasks);
      setNotes(data.notes);
      setModules(data.modules);
      setFiles(data.files);
      setDashboard({ stats: data.dashboard.stats, lastSyncedAt: data.dashboard.lastSyncedAt });
      setArchitecture(arch);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Не удалось загрузить данные");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBootstrap();
  }, []);

  const syncCodebase = async () => {
    if (!user) {
      requireAuth();
      return;
    }
    setSyncing(true);
    try {
      const result = await api.sync();
      await loadBootstrap();
      toast({ kind: "success", title: "Синхронизировано", desc: `${result.filesIndexed} файлов · ${result.modulesCount} модулей проиндексировано` });
    } catch (error) {
      if (handleAuthFailure(error)) return;
      toast({ kind: "error", title: "Не удалось синхронизировать", desc: error instanceof Error ? error.message : "API-сервер недоступен." });
    } finally {
      setSyncing(false);
    }
  };

  const requireAuth = () => {
    setAuthError(null);
    setAuthOpen(true);
    toast({ kind: "info", title: "Нужен вход", desc: "Авторизуйся, чтобы менять данные проекта." });
  };

  const handleAuthFailure = (error: unknown) => {
    const message = error instanceof Error ? error.message : "Ошибка авторизации";
    if (message.includes("401") || message.toLowerCase().includes("not authenticated")) {
      api.clearToken();
      setUser(null);
      requireAuth();
      return true;
    }
    return false;
  };

  const login = async (username: string, password: string) => {
    try {
      setAuthLoading(true);
      setAuthError(null);
      await api.login(username, password);
      const currentUser = await api.me();
      setUser(currentUser);
      setAuthOpen(false);
      toast({ kind: "success", title: "Вход выполнен", desc: `${currentUser.full_name} • ${currentUser.role}` });
    } catch (error) {
      api.clearToken();
      setUser(null);
      setAuthError(error instanceof Error ? error.message : "Не удалось войти");
    } finally {
      setAuthLoading(false);
    }
  };

  const logout = () => {
    api.clearToken();
    setUser(null);
    setAuthError(null);
    toast({ kind: "info", title: "Вы вышли из профиля", desc: "Токен удалён из фронтенда." });
  };

  const switchProfile = () => {
    logout();
    setAuthOpen(true);
  };

  const saveProfile = async (data: { nickname: string; email: string; specialty: string }) => {
    if (!user) { requireAuth(); return; }
    try {
      const updated = await api.updateProfile(data);
      setUser(updated);
      toast({ kind: "success", title: "Профиль обновлён", desc: `${updated.specialty} · ${updated.email}` });
    } catch (error) {
      if (handleAuthFailure(error)) return;
      toast({ kind: "error", title: "Не удалось сохранить профиль", desc: error instanceof Error ? error.message : "Ошибка сервера" });
      throw error; // оставить модалку открытой для повторной попытки
    }
  };

  const saveNote = async (n: Note) => {
    if (!user) {
      requireAuth();
      return;
    }
    try {
      const created = await api.createNote({ ...n, author: user.full_name || user.username });
      setNotes(p => [created, ...p]);
      toast({ kind: "success", title: "Заметка сохранена", desc: `${created.file}:${created.line}` });
      setNav({ screen: "notes", focusNote: created.id });
    } catch (error) {
      if (handleAuthFailure(error)) return;
      toast({ kind: "error", title: "Не удалось сохранить заметку", desc: "Проверь, что локальный API-сервер запущен." });
    }
  };
  const createTaskFromAI = async (title: string, breakdown: AIBreakdownResponse) => {
    if (!user) {
      requireAuth();
      return;
    }
    const id = `T-0${14 + tasks.length}`;
    const primaryFile = breakdown.suggested_files[0];
    const t: Task = {
      id, title, desc: "Создано через AI-анализ кодовой базы.", status: "not-started", priority: breakdown.priority,
      deadline: "30 июня 2026", assignee: user.full_name || user.username, mod: (primaryFile && FILE_MOD[primaryFile]) || "",
      files: breakdown.suggested_files,
      subs: breakdown.subtasks.map((s, i) => ({
        id: `${id}-S${i + 1}`, title: s.title, status: "not-started" as TaskStatus,
        complexity: s.complexity, risk: s.risk, files: s.files, desc: s.description, note: null,
      })),
    };
    try {
      const created = await api.createTask(t);
      setTasks(p => [created, ...p]); setNewTask(false);
      toast({ kind: "success", title: "Задача создана", desc: `${id} · ${breakdown.subtasks.length} подзадач сгенерировано AI` });
      setNav({ screen: "tasks", focusTask: id });
    } catch (error) {
      if (handleAuthFailure(error)) return;
      toast({ kind: "error", title: "Не удалось создать задачу", desc: "Проверь, что локальный API-сервер запущен." });
    }
  };

  const createTaskFromCode = async (title: string, file: string) => {
    if (!user) {
      requireAuth();
      return;
    }
    const id = `T-0${14 + tasks.length}`;
    const t: Task = {
      id, title, desc: `Создано из выделенного кода в ${file}.`, status: "not-started", priority: "high",
      deadline: "30 июня 2026", assignee: "Ты", mod: "Notifications", files: [file],
      subs: [
        { id: `${id}-S1`, title: "Воспроизвести гонку в тесте", status: "not-started", complexity: "Medium", risk: "High", files: [file], desc: "", note: null },
        { id: `${id}-S2`, title: "Синхронизировать чтение токена", status: "not-started", complexity: "Medium", risk: "High", files: [file], desc: "", note: null },
      ],
    };
    try {
      const created = await api.createTask(t);
      setTasks(p => [created, ...p]); setFromCode({ open: false, file: "", snippet: "", lines: [] });
      toast({ kind: "success", title: "Task created and linked", desc: `Привязано к ${file}` });
      setNav({ screen: "tasks", focusTask: id });
    } catch (error) {
      if (handleAuthFailure(error)) return;
      toast({ kind: "error", title: "Не удалось создать задачу", desc: "Проверь, что локальный API-сервер запущен." });
    }
  };
  const setTaskStatus = async (id: string, s: TaskStatus) => {
    if (!user) {
      requireAuth();
      return;
    }
    try {
      const updated = await api.updateTaskStatus(id, s);
      setTasks(p => p.map(t => t.id === id ? updated : t));
      toast({ kind: "info", title: "Статус обновлён", desc: statusMeta(s).label });
    } catch (error) {
      if (handleAuthFailure(error)) return;
      toast({ kind: "error", title: "Не удалось обновить статус", desc: "API-сервер недоступен или вернул ошибку." });
    }
  };
  const toggleSubtask = async (taskId: string, subtaskId: string) => {
    if (!user) {
      requireAuth();
      return;
    }
    const task = tasks.find(t => t.id === taskId);
    const sub = task?.subs.find(s => s.id === subtaskId);
    if (!task || !sub) return;
    const newSubStatus: TaskStatus = sub.status === "done" ? "not-started" : "done";
    try {
      await api.updateSubtaskStatus(subtaskId, newSubStatus);
      const newSubs = task.subs.map(s => s.id === subtaskId ? { ...s, status: newSubStatus } : s);
      setTasks(p => p.map(t => t.id === taskId ? { ...t, subs: newSubs } : t));
      const doneCount = newSubs.filter(s => s.status === "done").length;
      const derivedStatus: TaskStatus = newSubs.length > 0 && doneCount === newSubs.length
        ? "done"
        : doneCount > 0 ? "in-progress" : "not-started";
      if (derivedStatus !== task.status) {
        await setTaskStatus(taskId, derivedStatus);
      }
    } catch (error) {
      if (handleAuthFailure(error)) return;
      toast({ kind: "error", title: "Не удалось обновить подзадачу", desc: "API-сервер недоступен или вернул ошибку." });
    }
  };
  const setTaskPriority = async (id: string, pr: Priority) => {
    if (!user) {
      requireAuth();
      return;
    }
    try {
      const updated = await api.updateTaskPriority(id, pr);
      setTasks(p => p.map(t => t.id === id ? updated : t));
      toast({ kind: "info", title: "Приоритет обновлён", desc: prioMeta(pr).label });
    } catch (error) {
      if (handleAuthFailure(error)) return;
      toast({ kind: "error", title: "Не удалось обновить приоритет", desc: "API-сервер недоступен или вернул ошибку." });
    }
  };
  const setNoteStatus = async (id: string, s: Note["status"]) => {
    if (!user) {
      requireAuth();
      return;
    }
    try {
      const updated = await api.updateNoteStatus(id, s);
      setNotes(p => p.map(n => n.id === id ? updated : n));
      toast({ kind: "info", title: "Статус заметки", desc: noteStatusMeta(s).label });
    } catch (error) {
      if (handleAuthFailure(error)) return;
      toast({ kind: "error", title: "Не удалось обновить заметку", desc: "API-сервер недоступен или вернул ошибку." });
    }
  };
  const onCommand = (cmd: string) => {
    switch (cmd) {
      case "new-task": setNewTask(true); break;
      case "search": go({ screen: "search" }); break;
      case "architecture": go({ screen: "architecture" }); break;
      case "add-note": setNoteComposer({ open: true }); break;
      case "tasks": go({ screen: "tasks" }); break;
      case "ide": go({ screen: "ide" }); break;
      case "sync": syncCodebase(); break;
      case "settings": setSettings(true); break;
    }
  };

  const ctx: Record<Screen, string> = {
    dashboard: "Dashboard · Planify", tasks: "Задача T-001", architecture: "Карта архитектуры",
    ide: nav.focusFile || "NotificationService.kt", search: "AI-поиск", notes: "Заметки",
    files: "Файлы проекта", timeline: "Активность", onboarding: "Onboarding",
  };

  const screen = nav.screen;
  const view = () => {
    switch (screen) {
      case "dashboard": return <DashboardScreen tasks={tasks} notes={notes} modules={modules} files={files} stats={dashboard?.stats ?? null} go={go} onNewTask={() => setNewTask(true)} />;
      case "tasks": return <TaskDetailScreen tasks={tasks} focusTask={nav.focusTask} setTaskStatus={setTaskStatus} setTaskPriority={setTaskPriority} onToggleSubtask={toggleSubtask} go={go} />;
      case "architecture": return <ArchitectureScreen tasks={tasks} files={files} architecture={architecture} go={go} />;
      case "ide": return <IDEScreen notes={notes} tasks={tasks} files={files} focusFile={nav.focusFile} focusLines={nav.focusLines} onAddNote={(file, line) => setNoteComposer({ open: true, file, line })} onCreateTask={(file, snippet, lines) => setFromCode({ open: true, file, snippet, lines })} go={go} />;
      case "search": return <SearchScreen go={go} />;
      case "notes": return <NotesScreen notes={notes} focusNote={nav.focusNote} onNewNote={() => setNoteComposer({ open: true })} setNoteStatus={setNoteStatus} go={go} />;
      case "files": return <FilesScreen files={files} go={go} />;
      case "timeline": return <TimelineScreen go={go} />;
      case "onboarding": return <OnboardingScreen go={go} onSync={user ? async () => { const r = await api.sync(); await loadBootstrap(); return r; } : undefined} />;
    }
  };

  const overlays = (
    <>
      <NoteComposer open={noteComposer.open} defaultFile={noteComposer.file} defaultLine={noteComposer.line} onClose={() => setNoteComposer({ open: false })} onSave={saveNote} />
      <NewTaskModal open={newTask} onClose={() => setNewTask(false)} onCreate={createTaskFromAI} />
      <CreateTaskFromCode open={fromCode.open} file={fromCode.file} snippet={fromCode.snippet} lines={fromCode.lines} onClose={() => setFromCode({ open: false, file: "", snippet: "", lines: [] })} onCreate={createTaskFromCode} />
      <CommandPalette open={palette} onClose={() => setPalette(false)} onCommand={onCommand} />
      <SettingsModal open={settings} onClose={() => setSettings(false)} />
      <ProfileModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        user={user}
        onSave={saveProfile}
      />
      <LoginModal open={authOpen} onClose={() => { setAuthOpen(false); setAuthError(null); }} onSubmit={login} loading={authLoading} error={authError} />
    </>
  );


  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-[#080c08]" style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
        <Card className="p-6 w-[420px]" glow>
          <div className="text-lg font-semibold text-[#c9d8c5] mb-2">Загружаю проектные данные</div>
          <div className="text-sm text-[#6a8a6a]">Подключаю локальный бэкенд и подтягиваю задачи с заметками.</div>
        </Card>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="h-screen flex items-center justify-center bg-[#080c08]" style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
        <Card className="p-6 w-[460px]" glow>
          <div className="text-lg font-semibold text-[#c9d8c5] mb-2">Бэкенд не ответил</div>
          <div className="text-sm text-[#6a8a6a] mb-4 break-words">{loadError}</div>
          <Button onClick={loadBootstrap}>Повторить загрузку</Button>
        </Card>
      </div>
    );
  }
  if (screen === "onboarding") {
    return (
      <div className="h-screen overflow-hidden bg-[#080c08]" style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
        <OnboardingScreen go={go} onSync={user ? async () => { const r = await api.sync(); await loadBootstrap(); return r; } : undefined} />
        {overlays}
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#080c08]" style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}>
      <Sidebar active={screen} go={go} counts={{ tasks: tasks.length, notes: notes.length }} />
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <TopBar
          onPalette={() => setPalette(true)}
          onNewNote={() => setNoteComposer({ open: true })}
          onAI={() => setAiOpen(a => !a)}
          aiOpen={aiOpen}
          onSettings={() => setSettings(true)}
          onProfile={() => setProfileOpen(true)}
          go={go}
          user={user}
          onLogin={() => setAuthOpen(true)}
          onLogout={logout}
          onSwitchProfile={switchProfile}
          onSync={syncCodebase}
          syncing={syncing}
        />
        <SyncBar stats={dashboard?.stats ?? null} lastSyncedAt={dashboard?.lastSyncedAt ?? null} />
        <div className="flex-1 flex overflow-hidden">
          {view()}
          <AIAssistant open={aiOpen} onClose={() => setAiOpen(false)} context={ctx[screen]} />
        </div>
      </div>
      {overlays}
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AppInner />
    </ToastProvider>
  );
}








