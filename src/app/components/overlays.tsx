import React, { useEffect, useRef, useState } from "react";
import {
  X, StickyNote, Search, Plus, Zap, FileCode, Check, Sparkles,
  GitBranch, RefreshCw, Settings as SettingsIcon, ListChecks, Code2,
  CornerDownLeft, Send, Loader2, AlertTriangle, ArrowRight, Bell, User, ChevronDown, LogIn, LogOut,
} from "lucide-react";
import {
  cn, Button, Chip, SLabel, Card, Kbd, Dropdown, Spinner,
  Note, NoteType, NoteStatus, Task, Screen, NavTarget,
  FILE_LIST, FILE_MOD, NOTE_TYPES, NOTE_STATUS,
  noteStatusMeta,
} from "./kit";
import { api, type AIBreakdownResponse, type AIChatMessage } from "../api";

// ─── Modal shell ──────────────────────────────────────────────────────────────
function Backdrop({ onClose, children, align = "center" }: { onClose: () => void; children: React.ReactNode; align?: "center" | "top" }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [onClose]);
  return (
    <div className={cn("fixed inset-0 z-50 flex justify-center p-4", align === "top" ? "items-start pt-[12vh]" : "items-center")}>
      <div className="absolute inset-0 bg-black/65 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10" style={{ animation: "fadeIn 0.15s ease" }}>{children}</div>
    </div>
  );
}

// ─── Note Composer ────────────────────────────────────────────────────────────
export function NoteComposer({ open, defaultFile, defaultLine, onClose, onSave }: {
  open: boolean; defaultFile?: string; defaultLine?: number;
  onClose: () => void; onSave: (n: Note) => void;
}) {
  const [file, setFile] = useState(defaultFile || FILE_LIST[4]);
  const [line, setLine] = useState(String(defaultLine || ""));
  const [type, setType] = useState<NoteType>("todo");
  const [status, setStatus] = useState<NoteStatus>("open");
  const [text, setText] = useState("");
  const [task, setTask] = useState("");

  useEffect(() => {
    if (open) { setFile(defaultFile || FILE_LIST[4]); setLine(String(defaultLine || "")); }
  }, [open, defaultFile, defaultLine]);

  if (!open) return null;

  const save = () => {
    if (!text.trim()) return;
    onSave({
      id: `N-${Date.now()}`, file, line: parseInt(line) || 0, mod: FILE_MOD[file] || "Unknown",
      text: text.trim(), type, status, author: "Ты", time: "только что", tasks: task ? [task] : [],
    });
    setText(""); setTask(""); setLine(""); setType("todo"); setStatus("open");
    onClose();
  };

  const typeStyle: Record<NoteType, string> = {
    bug: "bg-[#ef4444]/12 border-[#ef4444]/40 text-[#ef4444]",
    "tech-debt": "bg-[#f59e0b]/12 border-[#f59e0b]/40 text-[#f59e0b]",
    refactor: "bg-[#3b82f6]/12 border-[#3b82f6]/40 text-[#60a5fa]",
    review: "bg-[#8b5cf6]/12 border-[#8b5cf6]/40 text-[#a78bfa]",
    todo: "bg-[#1a2d1a] border-[#2a4a2a] text-[#7ab87a]",
  };

  return (
    <Backdrop onClose={onClose}>
      <div className="w-[540px] rounded-lg bg-[#0d150d] border border-[#00e676]/25 shadow-[0_0_48px_rgba(0,230,118,0.12)] p-6">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded bg-[#00e676]/12 border border-[#00e676]/28 flex items-center justify-center">
              <StickyNote size={14} className="text-[#00e676]" />
            </div>
            <span className="text-lg font-semibold text-[#c9d8c5]">Заметка к коду</span>
          </div>
          <button onClick={onClose} className="text-[#3d6a3d] hover:text-[#7ab87a] p-1"><X size={18} /></button>
        </div>

        <div className="grid grid-cols-[1fr_120px] gap-3 mb-4">
          <div>
            <label className="block text-xs font-mono text-[#3d6a3d] mb-1.5 uppercase tracking-wider">Файл</label>
            <select value={file} onChange={e => setFile(e.target.value)}
              className="w-full bg-[#131d13] border border-[#1e3a1e] rounded px-3 py-2.5 text-sm font-mono text-[#7ab87a] outline-none focus:border-[#00e676]/40 cursor-pointer">
              {FILE_LIST.map(f => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-mono text-[#3d6a3d] mb-1.5 uppercase tracking-wider">Строка</label>
            <input type="number" value={line} onChange={e => setLine(e.target.value)} placeholder="42"
              className="w-full bg-[#131d13] border border-[#1e3a1e] rounded px-3 py-2.5 text-sm font-mono text-[#c9d8c5] outline-none focus:border-[#00e676]/40 placeholder-[#2a4a2a]" />
          </div>
        </div>

        <div className="flex items-center gap-2 mb-4 px-3 py-2 bg-[#131d13] border border-[#1e2e1e] rounded">
          <span className="text-xs font-mono text-[#3d6a3d]">Модуль:</span>
          <span className="text-sm font-mono text-[#00e676]">{FILE_MOD[file] || "—"}</span>
          {line && <span className="text-xs font-mono text-[#3d6a3d] ml-auto">Прикреплено к строке {line}</span>}
        </div>

        <div className="mb-4">
          <label className="block text-xs font-mono text-[#3d6a3d] mb-2 uppercase tracking-wider">Тип</label>
          <div className="flex gap-2 flex-wrap">
            {NOTE_TYPES.map(nt => (
              <button key={nt.value} onClick={() => setType(nt.value)}
                className={cn("px-3 py-1.5 rounded border text-sm font-medium transition-all",
                  type === nt.value ? typeStyle[nt.value] : "border-[#1a2d1a] text-[#4a6a4a] hover:border-[#2a4a2a] hover:text-[#5c7a5c]")}>
                {nt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-4">
          <label className="block text-xs font-mono text-[#3d6a3d] mb-2 uppercase tracking-wider">Статус</label>
          <Dropdown value={status} options={NOTE_STATUS} onChange={setStatus} />
        </div>

        <div className="mb-4">
          <label className="block text-xs font-mono text-[#3d6a3d] mb-2 uppercase tracking-wider">Текст заметки</label>
          <textarea value={text} onChange={e => setText(e.target.value)} rows={3} autoFocus
            placeholder="Напр.: Check if token is duplicated after repeated login."
            className="w-full bg-[#131d13] border border-[#1e3a1e] rounded px-3 py-2.5 text-sm text-[#c9d8c5] outline-none focus:border-[#00e676]/40 placeholder-[#2a4a2a] resize-none leading-relaxed" />
        </div>

        <div className="mb-6">
          <label className="block text-xs font-mono text-[#3d6a3d] mb-2 uppercase tracking-wider">Связать с задачей (опц.)</label>
          <select value={task} onChange={e => setTask(e.target.value)}
            className="w-full bg-[#131d13] border border-[#1e3a1e] rounded px-3 py-2.5 text-sm font-mono text-[#7ab87a] outline-none focus:border-[#00e676]/40 cursor-pointer">
            <option value="">— не привязывать —</option>
            <option value="T-001">T-001: Добавить систему уведомлений</option>
            <option value="T-007">T-007: Переделать авторизацию</option>
            <option value="T-012">T-012: Исправить логику оплаты</option>
          </select>
        </div>

        <div className="flex items-center gap-3">
          <Button onClick={save} disabled={!text.trim()} icon={Check} className="flex-1">Сохранить заметку</Button>
          <Button variant="ghost" onClick={onClose}>Отмена</Button>
        </div>
      </div>
    </Backdrop>
  );
}

// ─── New Task Modal (AI flow) ─────────────────────────────────────────────────
const AI_STAGES = ["Анализ кодовой базы…", "Поиск связанных модулей…", "Генерация подзадач…", "Оценка рисков…"];

export function NewTaskModal({ open, onClose, onCreate }: {
  open: boolean; onClose: () => void; onCreate: (title: string, breakdown: AIBreakdownResponse) => void;
}) {
  const [title, setTitle] = useState("Add push notifications");
  const [phase, setPhase] = useState<"input" | "loading" | "result" | "error">("input");
  const [stage, setStage] = useState(0);
  const [result, setResult] = useState<AIBreakdownResponse | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) { setPhase("input"); setStage(0); setTitle("Add push notifications"); setResult(null); setError(""); }
  }, [open]);

  useEffect(() => {
    if (phase !== "loading") return;
    const t = setInterval(() => setStage(s => (s + 1) % AI_STAGES.length), 700);
    return () => clearInterval(t);
  }, [phase]);

  const analyze = async () => {
    setPhase("loading"); setStage(0);
    try {
      const data = await api.aiBreakdown(title.trim());
      setResult(data);
      setPhase("result");
    } catch (e) {
      setError(e instanceof Error ? e.message : "AI недоступен");
      setPhase("error");
    }
  };

  if (!open) return null;

  return (
    <Backdrop onClose={onClose}>
      <div className="w-[560px] rounded-lg bg-[#0d150d] border border-[#00e676]/25 shadow-[0_0_48px_rgba(0,230,118,0.14)] p-6">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded bg-[#00e676]/12 border border-[#00e676]/28 flex items-center justify-center">
              <Sparkles size={14} className="text-[#00e676]" />
            </div>
            <span className="text-lg font-semibold text-[#c9d8c5]">Новая AI-задача</span>
          </div>
          <button onClick={onClose} className="text-[#3d6a3d] hover:text-[#7ab87a] p-1"><X size={18} /></button>
        </div>

        {phase === "input" && (
          <>
            <label className="block text-xs font-mono text-[#3d6a3d] mb-2 uppercase tracking-wider">Опиши большую задачу</label>
            <textarea value={title} onChange={e => setTitle(e.target.value)} rows={2} autoFocus
              className="w-full bg-[#131d13] border border-[#1e3a1e] rounded px-3 py-2.5 text-base text-[#c9d8c5] outline-none focus:border-[#00e676]/40 resize-none mb-3" />
            <div className="flex flex-wrap gap-2 mb-5">
              {["Add push notifications", "Переделать авторизацию", "Исправить логику оплаты"].map(s => (
                <button key={s} onClick={() => setTitle(s)}
                  className="text-xs font-mono text-[#3d6a3d] hover:text-[#7ab87a] bg-[#0f1a0f] border border-[#1e2e1e] px-2.5 py-1 rounded">{s}</button>
              ))}
            </div>
            <div className="bg-[#0f1a0f] border border-[#1e2e1e] rounded p-3 mb-5 flex items-start gap-2.5">
              <Zap size={14} className="text-[#00e676] shrink-0 mt-0.5" />
              <p className="text-sm text-[#6a8a6a] leading-relaxed">AI проанализирует проект, найдёт связанные модули и автоматически разобьёт задачу на подзадачи.</p>
            </div>
            <div className="flex items-center gap-3">
              <Button onClick={analyze} disabled={!title.trim()} icon={Sparkles} className="flex-1">Проанализировать с AI</Button>
              <Button variant="ghost" onClick={onClose}>Отмена</Button>
            </div>
          </>
        )}

        {phase === "loading" && (
          <div className="py-4">
            <div className="text-sm text-[#7ab87a] mb-5 font-mono">"{title}"</div>
            <div className="space-y-3">
              {AI_STAGES.map((s, i) => (
                <div key={s} className="flex items-center gap-3">
                  <div className="w-5 h-5 shrink-0 flex items-center justify-center">
                    {i === stage ? <Loader2 size={14} className="animate-spin text-[#00e676]" />
                      : <div className="w-2 h-2 rounded-full bg-[#1e3a1e]" />}
                  </div>
                  <span className={cn("text-sm font-mono", i === stage ? "text-[#9abc9a]" : "text-[#3d6a3d]")}>{s}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {phase === "error" && (
          <div>
            <div className="flex items-start gap-2.5 mb-5 px-3 py-2.5 bg-[#ef4444]/8 border border-[#ef4444]/30 rounded">
              <AlertTriangle size={15} className="text-[#ef4444] shrink-0 mt-0.5" />
              <span className="text-sm text-[#c9d8c5]">{error}</span>
            </div>
            <div className="flex items-center gap-3">
              <Button onClick={analyze} icon={Sparkles} className="flex-1">Повторить</Button>
              <Button variant="ghost" onClick={onClose}>Отмена</Button>
            </div>
          </div>
        )}

        {phase === "result" && result && (
          <div>
            <div className="flex items-center gap-2 mb-4 px-3 py-2.5 bg-[#00e676]/8 border border-[#00e676]/25 rounded">
              <Check size={15} className="text-[#00e676]" />
              <span className="text-sm font-medium text-[#c9d8c5]">
                AI разбил задачу на {result.subtasks.length} подзадач{result.source === "fallback" ? " (fallback, AI недоступен)" : ""}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 mb-4">
              {[
                { v: String(result.subtasks.length), l: "Подзадач" },
                { v: String(result.suggested_files.length), l: "Файлов" },
                { v: result.priority, l: "Приоритет" },
              ].map(s => (
                <div key={s.l} className="bg-[#0f1a0f] border border-[#1e2e1e] rounded p-2.5 text-center">
                  <div className="text-lg font-mono font-bold text-[#00e676]">{s.v}</div>
                  <div className="text-xs text-[#3d6a3d] mt-0.5">{s.l}</div>
                </div>
              ))}
            </div>
            <SLabel>Сгенерированные подзадачи</SLabel>
            <div className="space-y-1.5 mb-4 max-h-44 overflow-y-auto">
              {result.subtasks.map((s, i) => (
                <div key={`${s.title}-${i}`} className="flex items-center gap-2.5 text-sm bg-[#0f1a0f] border border-[#1e2e1e] rounded px-3 py-2">
                  <span className="text-xs font-mono text-[#2a4a2a] w-4">{i + 1}</span>
                  <span className="text-[#8aaa8a]">{s.title}</span>
                </div>
              ))}
            </div>
            {result.starting_point && (
              <div className="bg-[#0f1a0f] border border-[#1e2e1e] border-l-2 border-l-[#00e676]/50 rounded p-3 mb-5">
                <div className="text-xs font-mono text-[#3d6a3d] mb-1">Рекомендуем начать с</div>
                <div className="text-sm font-mono text-[#00e676]">{result.starting_point}</div>
              </div>
            )}
            <Button onClick={() => onCreate(title, result)} icon={ArrowRight} className="w-full">Открыть задачу</Button>
          </div>
        )}
      </div>
    </Backdrop>
  );
}

// ─── Create Task From Code (drawer) ───────────────────────────────────────────
export function CreateTaskFromCode({ open, file, snippet, lines, onClose, onCreate }: {
  open: boolean; file: string; snippet: string; lines: number[];
  onClose: () => void; onCreate: (title: string, file: string) => void;
}) {
  const [phase, setPhase] = useState<"form" | "success">("form");
  const [title, setTitle] = useState("Исправить race condition при регистрации токена");
  useEffect(() => { if (open) { setPhase("form"); setTitle("Исправить race condition при регистрации токена"); } }, [open]);
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/55" onClick={onClose} />
      <div className="relative z-10 w-[440px] h-full bg-[#0a100a] border-l border-[#00e676]/20 shadow-[0_0_48px_rgba(0,0,0,0.6)] overflow-y-auto"
        style={{ animation: "slideLeft 0.2s ease" }}>
        <div className="sticky top-0 bg-[#0a100a] border-b border-[#1a2d1a] px-5 py-4 flex items-center justify-between z-10">
          <div className="flex items-center gap-2.5">
            <Code2 size={15} className="text-[#00e676]" />
            <span className="text-base font-semibold text-[#c9d8c5]">Задача из кода</span>
          </div>
          <button onClick={onClose} className="text-[#3d6a3d] hover:text-[#7ab87a] p-1"><X size={18} /></button>
        </div>

        {phase === "form" ? (
          <div className="p-5 space-y-5">
            <div>
              <SLabel>Выбранный код</SLabel>
              <div className="flex items-center gap-2 mb-2 font-mono text-sm">
                <FileCode size={13} className="text-[#00e676]" />
                <span className="text-[#7ab87a]">{file}</span>
                <span className="text-[#3d6a3d]">· строки {lines[0]}–{lines[lines.length - 1]}</span>
              </div>
              <pre className="bg-[#080c08] border border-[#1a2d1a] rounded p-3 font-mono text-sm text-[#9abc9a] whitespace-pre-wrap leading-6 overflow-x-auto">{snippet}</pre>
            </div>

            <Card className="p-3" glow>
              <div className="flex items-center gap-2 mb-1.5">
                <Zap size={13} className="text-[#00e676]" />
                <span className="text-xs font-mono text-[#00e676] uppercase tracking-widest">AI пояснение</span>
              </div>
              <p className="text-sm text-[#7a9a7a] leading-relaxed">Этот участок получает push-токен и отправляет его на сервер. Потенциальная гонка: токен может обновиться между чтением и отправкой.</p>
            </Card>

            <div>
              <label className="block text-xs font-mono text-[#3d6a3d] mb-2 uppercase tracking-wider">Предложенный заголовок</label>
              <input value={title} onChange={e => setTitle(e.target.value)}
                className="w-full bg-[#131d13] border border-[#1e3a1e] rounded px-3 py-2.5 text-sm text-[#c9d8c5] outline-none focus:border-[#00e676]/40" />
            </div>

            <div>
              <SLabel>Предложенные подзадачи</SLabel>
              <div className="space-y-1.5">
                {["Воспроизвести гонку в тесте", "Синхронизировать чтение токена", "Добавить проверку актуальности"].map((s, i) => (
                  <div key={s} className="flex items-center gap-2.5 text-sm bg-[#0f1a0f] border border-[#1e2e1e] rounded px-3 py-2">
                    <span className="text-xs font-mono text-[#2a4a2a] w-4">{i + 1}</span><span className="text-[#8aaa8a]">{s}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div><SLabel>Риск</SLabel><Chip label="ВЫСОКИЙ" color="red" dot /></div>
              <div><SLabel>Приоритет</SLabel><Chip label="ВЫСОКИЙ" color="amber" dot /></div>
            </div>

            <div>
              <SLabel>Связанные файлы</SLabel>
              {["PushTokenHandler.kt", "SessionManager.kt", "AuthService.kt"].map(f => (
                <div key={f} className="flex items-center gap-2 text-sm font-mono text-[#5c7a5c] py-1"><FileCode size={11} className="text-[#2a4a2a]" />{f}</div>
              ))}
            </div>

            <Button onClick={() => setPhase("success")} icon={Plus} className="w-full">Создать связанную задачу</Button>
          </div>
        ) : (
          <div className="p-5">
            <div className="flex flex-col items-center text-center py-8">
              <div className="w-14 h-14 rounded-full bg-[#00e676]/12 border border-[#00e676]/30 flex items-center justify-center mb-4 shadow-[0_0_24px_rgba(0,230,118,0.2)]">
                <Check size={26} className="text-[#00e676]" />
              </div>
              <h3 className="text-lg font-semibold text-[#c9d8c5] mb-1.5">Задача создана</h3>
              <p className="text-sm text-[#6a8a6a] leading-relaxed mb-1">Привязана к <span className="text-[#7ab87a] font-mono">{file}</span></p>
              <p className="text-xs font-mono text-[#3d6a3d]">строки {lines[0]}–{lines[lines.length - 1]}</p>
            </div>
            <Card className="p-4 mb-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs font-mono text-[#3d6a3d]">T-014</span>
                <Chip label="НЕ НАЧАТА" color="muted" dot />
                <Chip label="ВЫСОКИЙ" color="amber" dot />
              </div>
              <div className="text-sm font-medium text-[#c9d8c5]">{title}</div>
            </Card>
            <Button onClick={() => onCreate(title, file)} icon={ArrowRight} className="w-full">Открыть задачу</Button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Command Palette ──────────────────────────────────────────────────────────
export function CommandPalette({ open, onClose, onCommand }: {
  open: boolean; onClose: () => void; onCommand: (id: string) => void;
}) {
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const cmds = [
    { id: "new-task", label: "Создать задачу", icon: Plus, hint: "AI" },
    { id: "search", label: "Поиск по коду", icon: Search, hint: "" },
    { id: "architecture", label: "Открыть карту архитектуры", icon: GitBranch, hint: "" },
    { id: "add-note", label: "Добавить заметку к коду", icon: StickyNote, hint: "" },
    { id: "tasks", label: "Показать активные задачи", icon: ListChecks, hint: "" },
    { id: "ide", label: "Открыть IDE View", icon: Code2, hint: "" },
    { id: "sync", label: "Синхронизировать с IDE", icon: RefreshCw, hint: "" },
    { id: "settings", label: "Открыть настройки", icon: SettingsIcon, hint: "" },
  ];
  const filtered = cmds.filter(c => c.label.toLowerCase().includes(q.toLowerCase()));
  useEffect(() => { if (open) { setQ(""); setIdx(0); } }, [open]);
  useEffect(() => { setIdx(0); }, [q]);
  if (!open) return null;

  const run = (id: string) => { onCommand(id); onClose(); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setIdx(i => Math.min(i + 1, filtered.length - 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setIdx(i => Math.max(i - 1, 0)); }
    if (e.key === "Enter" && filtered[idx]) run(filtered[idx].id);
  };

  return (
    <Backdrop onClose={onClose} align="top">
      <div className="w-[580px] rounded-lg bg-[#0d150d] border border-[#00e676]/25 shadow-[0_0_48px_rgba(0,230,118,0.12)] overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#1a2d1a]">
          <Search size={16} className="text-[#00e676]" />
          <input autoFocus value={q} onChange={e => setQ(e.target.value)} onKeyDown={onKey}
            placeholder="Введите команду или поиск…"
            className="flex-1 bg-transparent text-base text-[#c9d8c5] placeholder-[#3d6a3d] outline-none" />
          <Kbd>esc</Kbd>
        </div>
        <div className="py-2 max-h-80 overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-[#3d6a3d]">Ничего не найдено</div>
          ) : filtered.map((c, i) => (
            <button key={c.id} onClick={() => run(c.id)} onMouseEnter={() => setIdx(i)}
              className={cn("w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors", i === idx ? "bg-[#00e676]/8" : "")}>
              <c.icon size={15} className={i === idx ? "text-[#00e676]" : "text-[#3d6a3d]"} />
              <span className={cn("text-sm flex-1", i === idx ? "text-[#c9d8c5]" : "text-[#7a9a7a]")}>{c.label}</span>
              {c.hint && <Chip label={c.hint} color="green" />}
              {i === idx && <CornerDownLeft size={13} className="text-[#3d6a3d]" />}
            </button>
          ))}
        </div>
        <div className="px-4 py-2.5 border-t border-[#1a2d1a] flex items-center gap-4 text-xs font-mono text-[#3d6a3d]">
          <span className="flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd> навигация</span>
          <span className="flex items-center gap-1"><Kbd>↵</Kbd> выбрать</span>
        </div>
      </div>
    </Backdrop>
  );
}

// ─── AI Assistant Panel ───────────────────────────────────────────────────────
interface ChatMsg { role: "user" | "ai"; text: string; }
export function AIAssistant({ open, onClose, context }: { open: boolean; onClose: () => void; context: string }) {
  const [msgs, setMsgs] = useState<ChatMsg[]>([
    { role: "ai", text: "Привет! Я вижу контекст проекта Planify. Спроси что-нибудь о коде, задачах или архитектуре." },
  ]);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, thinking]);

  const prompts = ["Объясни этот файл", "Найди рискованные места", "Разбей задачу на шаги", "Покажи файлы по уведомлениям", "Найди все TODO-заметки"];

  const send = async (text: string) => {
    if (!text.trim()) return;
    const history: AIChatMessage[] = msgs.map(m => ({ role: m.role === "ai" ? "assistant" as const : "user" as const, text: m.text }));
    setMsgs(m => [...m, { role: "user", text }]);
    setInput(""); setThinking(true);
    try {
      const data = await api.aiChat(text, history, context);
      setMsgs(m => [...m, { role: "ai", text: data.reply }]);
    } catch (e) {
      setMsgs(m => [...m, { role: "ai", text: e instanceof Error ? e.message : "AI недоступен" }]);
    } finally {
      setThinking(false);
    }
  };

  if (!open) return null;
  return (
    <div className="w-[340px] shrink-0 border-l border-[#1a2d1a] bg-[#0a100a] flex flex-col h-full">
      <div className="px-4 py-3 border-b border-[#1a2d1a] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2"><Sparkles size={15} className="text-[#00e676]" /><span className="text-base font-semibold text-[#c9d8c5]">AI Assistant</span></div>
        <button onClick={onClose} className="text-[#3d6a3d] hover:text-[#7ab87a]"><X size={16} /></button>
      </div>
      <div className="px-4 py-2 border-b border-[#1a2d1a] shrink-0">
        <div className="text-xs font-mono text-[#3d6a3d]">Контекст: <span className="text-[#7ab87a]">{context}</span></div>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {msgs.map((m, i) => (
          <div key={i} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
            <div className={cn("max-w-[85%] rounded-lg px-3 py-2 text-sm leading-relaxed",
              m.role === "user" ? "bg-[#00e676]/12 border border-[#00e676]/25 text-[#c9d8c5]" : "bg-[#0d150d] border border-[#1a2d1a] text-[#8aaa8a]")}>
              {m.text}
            </div>
          </div>
        ))}
        {thinking && (
          <div className="flex justify-start"><div className="bg-[#0d150d] border border-[#1a2d1a] rounded-lg px-3 py-2 flex items-center gap-2"><Spinner size={13} /><span className="text-sm text-[#5c7a5c]">Думаю…</span></div></div>
        )}
        <div ref={endRef} />
      </div>
      <div className="p-3 border-t border-[#1a2d1a] shrink-0">
        <div className="flex flex-wrap gap-1.5 mb-2.5">
          {prompts.map(p => (
            <button key={p} onClick={() => send(p)}
              className="text-xs font-mono text-[#3d6a3d] hover:text-[#00e676] bg-[#0f1a0f] border border-[#1e2e1e] hover:border-[#00e676]/25 px-2 py-1 rounded transition-colors">{p}</button>
          ))}
        </div>
        <div className="flex items-center gap-2 bg-[#131d13] border border-[#1e3a1e] rounded px-3 py-2 focus-within:border-[#00e676]/40">
          <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === "Enter" && send(input)}
            placeholder="Спроси AI…" className="flex-1 bg-transparent text-sm text-[#c9d8c5] placeholder-[#3d6a3d] outline-none" />
          <button onClick={() => send(input)} className="text-[#00e676] hover:scale-110 transition-transform"><Send size={15} /></button>
        </div>
      </div>
    </div>
  );
}

// ─── Settings Modal ───────────────────────────────────────────────────────────
export function SettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [tab, setTab] = useState("general");
  if (!open) return null;
  const tabs = [{ id: "general", label: "Общие" }, { id: "ide", label: "IDE" }, { id: "ai", label: "AI" }, { id: "theme", label: "Тема" }];
  return (
    <Backdrop onClose={onClose}>
      <div className="w-[620px] rounded-lg bg-[#0d150d] border border-[#1a2d1a] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1a2d1a]">
          <div className="flex items-center gap-2.5"><SettingsIcon size={15} className="text-[#00e676]" /><span className="text-lg font-semibold text-[#c9d8c5]">Настройки</span></div>
          <button onClick={onClose} className="text-[#3d6a3d] hover:text-[#7ab87a] p-1"><X size={18} /></button>
        </div>
        <div className="flex">
          <div className="w-40 border-r border-[#1a2d1a] py-2">
            {tabs.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)}
                className={cn("w-full text-left px-4 py-2.5 text-sm transition-colors", tab === t.id ? "text-[#00e676] bg-[#00e676]/6 border-r-2 border-[#00e676]" : "text-[#5c7a5c] hover:text-[#9ab89a]")}>{t.label}</button>
            ))}
          </div>
          <div className="flex-1 p-5 min-h-[260px]">
            {tab === "general" && (
              <div className="space-y-4">
                {[["Автосинхронизация с IDE", true], ["Показывать AI-подсказки", true], ["Бинарный фон", true], ["Уведомления о рисках", false]].map(([l, on]) => (
                  <div key={l as string} className="flex items-center justify-between">
                    <span className="text-sm text-[#8aaa8a]">{l}</span>
                    <div className={cn("w-9 h-5 rounded-full relative transition-colors", on ? "bg-[#00e676]/30" : "bg-[#1a2d1a]")}>
                      <div className={cn("absolute top-0.5 w-4 h-4 rounded-full transition-all", on ? "left-4 bg-[#00e676]" : "left-0.5 bg-[#3d6a3d]")} />
                    </div>
                  </div>
                ))}
              </div>
            )}
            {tab === "ide" && <p className="text-sm text-[#6a8a6a] leading-relaxed">Плагин подключён к VS Code. Индексация запускается автоматически при изменении файлов. Последняя синхронизация: 2 минуты назад.</p>}
            {tab === "ai" && <p className="text-sm text-[#6a8a6a] leading-relaxed">Модель: claude-opus-4-8. Семантический поиск и генерация подзадач включены. Эмбеддинги кода обновляются при индексации.</p>}
            {tab === "theme" && <p className="text-sm text-[#6a8a6a] leading-relaxed">Тема: Matrix Dark. Неоново-зелёный акцент, бинарный фон, terminal-детали.</p>}
          </div>
        </div>
      </div>
    </Backdrop>
  );
}

// ─── Notifications Dropdown ───────────────────────────────────────────────────
export function NotificationsMenu({ open, onClose, onGo }: { open: boolean; onClose: () => void; onGo: (n: NavTarget) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); };
    if (open) document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open, onClose]);
  if (!open) return null;
  const items = [
    { icon: Zap, color: "text-[#60a5fa]", text: "AI: рекомендация начать с NotificationService", time: "5м", nav: { screen: "tasks" as Screen, focusTask: "T-001" } },
    { icon: AlertTriangle, color: "text-[#f59e0b]", text: "Обнаружен высокий риск в TokenInterceptor.kt", time: "1ч", nav: { screen: "ide" as Screen, focusFile: "TokenInterceptor.kt", focusLines: [47] } },
    { icon: Check, color: "text-[#00e676]", text: "ST-02 закрыта: хранение push token", time: "2ч", nav: { screen: "tasks" as Screen, focusTask: "T-001" } },
    { icon: StickyNote, color: "text-[#a78bfa]", text: "Новая заметка к NotificationService.kt:8", time: "3ч", nav: { screen: "notes" as Screen, focusNote: "N-02" } },
  ];
  return (
    <div ref={ref} className="absolute right-0 top-10 z-40 w-80 rounded-lg bg-[#0d150d] border border-[#2a4a2a] shadow-2xl overflow-hidden">
      <div className="px-4 py-2.5 border-b border-[#1a2d1a] flex items-center justify-between">
        <span className="text-sm font-semibold text-[#c9d8c5]">Уведомления</span>
        <span className="text-xs font-mono text-[#3d6a3d]">4 новых</span>
      </div>
      <div className="max-h-80 overflow-y-auto">
        {items.map((it, i) => (
          <button key={i} onClick={() => { onGo(it.nav); onClose(); }}
            className="w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-[#0f1a0f] border-b border-[#0f1a0f] transition-colors">
            <it.icon size={14} className={cn("shrink-0 mt-0.5", it.color)} />
            <span className="flex-1 text-sm text-[#8aaa8a] leading-snug">{it.text}</span>
            <span className="text-xs font-mono text-[#2a4a2a] shrink-0">{it.time}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Profile Menu ─────────────────────────────────────────────────────────────
export function ProfileMenu({ open, onClose, onSettings }: { open: boolean; onClose: () => void; onSettings: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); };
    if (open) document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div ref={ref} className="absolute right-0 top-10 z-40 w-56 rounded-lg bg-[#0d150d] border border-[#2a4a2a] shadow-2xl overflow-hidden py-1">
      <div className="px-4 py-3 border-b border-[#1a2d1a]">
        <div className="text-sm font-semibold text-[#c9d8c5]">Dev User</div>
        <div className="text-xs font-mono text-[#3d6a3d]">dev@planify.io</div>
      </div>
      {[{ icon: User, label: "Профиль" }, { icon: SettingsIcon, label: "Настройки", action: onSettings }, { icon: GitBranch, label: "Сменить проект" }].map(it => (
        <button key={it.label} onClick={() => { it.action?.(); onClose(); }}
          className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-[#7a9a7a] hover:bg-[#0f1a0f] hover:text-[#9ab89a] transition-colors">
          <it.icon size={14} className="text-[#3d6a3d]" />{it.label}
        </button>
      ))}
    </div>
  );
}

export function LoginModal({ open, onClose, onSubmit, loading, error }: {
  open: boolean;
  onClose: () => void;
  onSubmit: (username: string, password: string) => void | Promise<void>;
  loading?: boolean;
  error?: string | null;
}) {
  const [username, setUsername] = useState("backend");
  const [password, setPassword] = useState("backend123");

  useEffect(() => {
    if (open) {
      setUsername("backend");
      setPassword("backend123");
    }
  }, [open]);

  if (!open) return null;

  return (
    <Backdrop onClose={onClose}>
      <div className="w-[420px] rounded-lg bg-[#0d150d] border border-[#00e676]/25 shadow-[0_0_48px_rgba(0,230,118,0.12)] p-6">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded bg-[#00e676]/12 border border-[#00e676]/28 flex items-center justify-center">
              <User size={14} className="text-[#00e676]" />
            </div>
            <span className="text-lg font-semibold text-[#c9d8c5]">Войти в профиль</span>
          </div>
          <button onClick={onClose} className="text-[#3d6a3d] hover:text-[#7ab87a] p-1"><X size={18} /></button>
        </div>

        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); onSubmit(username.trim(), password); }}>
          <div>
            <label className="block text-xs font-mono text-[#3d6a3d] mb-2 uppercase tracking-wider">Логин</label>
            <input value={username} onChange={(e) => setUsername(e.target.value)} autoFocus placeholder="backend"
              className="w-full bg-[#131d13] border border-[#1e3a1e] rounded px-3 py-2.5 text-sm text-[#c9d8c5] outline-none focus:border-[#00e676]/40 placeholder-[#2a4a2a]" />
          </div>
          <div>
            <label className="block text-xs font-mono text-[#3d6a3d] mb-2 uppercase tracking-wider">Пароль</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="backend123"
              className="w-full bg-[#131d13] border border-[#1e3a1e] rounded px-3 py-2.5 text-sm text-[#c9d8c5] outline-none focus:border-[#00e676]/40 placeholder-[#2a4a2a]" />
          </div>

          <div className="rounded border border-[#1e2e1e] bg-[#0f1a0f] px-3 py-2.5 text-xs font-mono text-[#5c7a5c]">backend / backend123</div>
          {error ? <div className="rounded border border-[#ef4444]/30 bg-[#ef4444]/8 px-3 py-2 text-sm text-[#fca5a5]">{error}</div> : null}

          <div className="flex items-center gap-3 pt-2">
            <Button type="submit" loading={loading} disabled={!username.trim() || !password} className="flex-1">Войти</Button>
            <Button variant="ghost" onClick={onClose}>Отмена</Button>
          </div>
        </form>
      </div>
    </Backdrop>
  );
}

export function AuthProfileMenu({
  open, onClose, onSettings, onProfile, user, onLogin, onLogout, onSwitchProfile,
}: {
  open: boolean;
  onClose: () => void;
  onSettings: () => void;
  onProfile: () => void;
  user: { full_name: string; username: string; role: string } | null;
  onLogin: () => void;
  onLogout: () => void;
  onSwitchProfile: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); };
    if (open) document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div ref={ref} className="absolute right-0 top-10 z-40 w-56 rounded-lg bg-[#0d150d] border border-[#2a4a2a] shadow-2xl overflow-hidden py-1">
      <div className="px-4 py-3 border-b border-[#1a2d1a]">
        <div className="text-sm font-semibold text-[#c9d8c5]">{user?.full_name || "Гость"}</div>
        <div className="text-xs font-mono text-[#3d6a3d]">{user ? `${user.username} • ${user.role}` : "Не авторизован"}</div>
      </div>
      {[
        { icon: User, label: "Профиль", action: onProfile },
        user ? { icon: RefreshCw, label: "Сменить профиль", action: onSwitchProfile } : { icon: LogIn, label: "Войти", action: onLogin },
        ...(user ? [{ icon: LogOut, label: "Выйти", action: onLogout }] : []),
        { icon: SettingsIcon, label: "Настройки", action: onSettings },
      ].map(it => (
        <button key={it.label} onClick={() => { it.action?.(); onClose(); }}
          className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-[#7a9a7a] hover:bg-[#0f1a0f] hover:text-[#9ab89a] transition-colors">
          <it.icon size={14} className="text-[#3d6a3d]" />{it.label}
        </button>
      ))}
    </div>
  );
}

// ─── Profile Modal ──────────────────────────────────────────────────────────
// Специальности из макета Figma. value — короткая метка для бейджа, label — подпись в сетке.
const SPECIALTIES: { value: string; label: string }[] = [
  { value: "Frontend", label: "Frontend-разработчик" },
  { value: "Backend", label: "Backend-разработчик" },
  { value: "Fullstack", label: "Fullstack-разработчик" },
  { value: "Analyst", label: "Аналитик" },
  { value: "QA", label: "QA-инженер" },
  { value: "DevOps", label: "DevOps-инженер" },
  { value: "Design", label: "Дизайнер" },
  { value: "PM", label: "Project Manager" },
];

// Дефолтная специальность по системной роли пользователя.
function specialtyFromRole(role?: string): string {
  switch (role) {
    case "frontend": return "Frontend";
    case "backend": return "Backend";
    case "admin": return "Fullstack";
    default: return "Fullstack";
  }
}

export function ProfileModal({ open, onClose, user, onSave }: {
  open: boolean;
  onClose: () => void;
  user: { full_name: string; username: string; role: string; nickname?: string; email?: string; specialty?: string } | null;
  onSave: (data: { nickname: string; email: string; specialty: string }) => void | Promise<void>;
}) {
  const [nickname, setNickname] = useState("");
  const [email, setEmail] = useState("");
  const [specialty, setSpecialty] = useState("Fullstack");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setNickname(user?.nickname || user?.username || "dev_user");
      setEmail(user?.email || (user ? `${user.username}@planify.io` : "dev@planify.io"));
      setSpecialty(user?.specialty || specialtyFromRole(user?.role));
    }
  }, [open, user]);

  if (!open) return null;

  const handle = "@" + (nickname.trim() || "dev_user");

  const save = async () => {
    setSaving(true);
    try {
      await onSave({ nickname: nickname.trim(), email: email.trim(), specialty });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Backdrop onClose={onClose}>
      <div className="w-[440px] rounded-lg bg-[#0d150d] border border-[#00e676]/25 shadow-[0_0_48px_rgba(0,230,118,0.12)] p-6">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded bg-[#00e676]/12 border border-[#00e676]/28 flex items-center justify-center">
              <User size={14} className="text-[#00e676]" />
            </div>
            <span className="text-lg font-semibold text-[#c9d8c5]">Профиль</span>
          </div>
          <button onClick={onClose} className="text-[#3d6a3d] hover:text-[#7ab87a] p-1"><X size={18} /></button>
        </div>

        {/* Карточка пользователя */}
        <div className="flex items-center gap-3 rounded-lg border border-[#1e3a1e] bg-[#0f1a0f] px-3.5 py-3 mb-5">
          <div className="w-10 h-10 rounded-full bg-[#00e676]/12 border border-[#00e676]/30 flex items-center justify-center">
            <User size={17} className="text-[#00e676]" />
          </div>
          <div>
            <div className="text-sm font-semibold text-[#c9d8c5]">{handle}</div>
            <span className="inline-flex items-center gap-1.5 mt-1 text-xs font-mono text-[#00e676]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00e676]" />{specialty}
            </span>
          </div>
        </div>

        {/* Никнейм + Email */}
        <div className="grid grid-cols-2 gap-3 mb-5">
          <div>
            <label className="block text-xs font-mono text-[#3d6a3d] mb-2 uppercase tracking-wider">Никнейм</label>
            <input value={nickname} onChange={(e) => setNickname(e.target.value)}
              className="w-full bg-[#131d13] border border-[#1e3a1e] rounded px-3 py-2.5 text-sm text-[#c9d8c5] outline-none focus:border-[#00e676]/40 placeholder-[#2a4a2a]" />
          </div>
          <div>
            <label className="block text-xs font-mono text-[#3d6a3d] mb-2 uppercase tracking-wider">Email</label>
            <input value={email} onChange={(e) => setEmail(e.target.value)} type="email"
              className="w-full bg-[#131d13] border border-[#1e3a1e] rounded px-3 py-2.5 text-sm text-[#c9d8c5] outline-none focus:border-[#00e676]/40 placeholder-[#2a4a2a]" />
          </div>
        </div>

        {/* Специальность */}
        <label className="block text-xs font-mono text-[#3d6a3d] mb-2 uppercase tracking-wider">Специальность</label>
        <div className="grid grid-cols-2 gap-2 mb-6">
          {SPECIALTIES.map(s => {
            const on = specialty === s.value;
            return (
              <button key={s.value} onClick={() => setSpecialty(s.value)}
                className={cn("flex items-center justify-between px-3 py-2.5 rounded border text-sm text-left transition-colors",
                  on ? "bg-[#00e676]/10 border-[#00e676]/40 text-[#00e676]" : "bg-[#131d13] border-[#1e3a1e] text-[#7a9a7a] hover:border-[#2a4a2a]")}>
                <span className="truncate">{s.label}</span>
                {on && <Check size={14} className="text-[#00e676] shrink-0 ml-1.5" />}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <Button icon={Check} className="flex-1" loading={saving} onClick={save}>
            Сохранить профиль
          </Button>
          <Button variant="ghost" onClick={onClose} disabled={saving}>Отмена</Button>
        </div>
      </div>
    </Backdrop>
  );
}
