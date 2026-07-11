const TASK_STATUSES = new Set(["not-started", "in-progress", "blocked", "review", "done"]);
const PRIORITIES = new Set(["low", "medium", "high", "critical"]);
const NOTE_STATUSES = new Set(["open", "needs-review", "resolved", "archived"]);
const NOTE_TYPES = new Set(["bug", "tech-debt", "refactor", "review", "todo"]);

const parseNumericTail = (value, prefix) => {
  if (!value?.startsWith(prefix)) return 0;
  const numeric = Number.parseInt(value.slice(prefix.length), 10);
  return Number.isFinite(numeric) ? numeric : 0;
};

export const nextId = (items, prefix, width = 3) => {
  const maxId = items.reduce((max, item) => Math.max(max, parseNumericTail(item.id, prefix)), 0);
  return `${prefix}${String(maxId + 1).padStart(width, "0")}`;
};

const collectSubtasks = (tasks) => tasks.flatMap((task) => task.subs || []);

export const nextSubtaskId = (tasks) => nextId(collectSubtasks(tasks), "ST-", 2);

const ensureString = (value, field) => {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Field "${field}" is required`);
  }
  return value.trim();
};

const ensureOptionalString = (value, fallback = "") => (typeof value === "string" ? value.trim() : fallback);
const ensureArray = (value, field) => Array.isArray(value) ? value : (() => { throw new Error(`Field "${field}" must be an array`); })();
const ensureEnum = (value, allowed, field, fallback) => allowed.has(value) ? value : fallback;

export const sanitizeTaskPayload = (payload, existingTasks) => {
  const files = Array.isArray(payload.files) ? payload.files.filter((item) => typeof item === "string" && item.trim()) : [];
  const nextSubIdFactory = (() => {
    let current = parseNumericTail(nextSubtaskId(existingTasks), "ST-");
    return () => `ST-${String(current++).padStart(2, "0")}`;
  })();

  const subs = Array.isArray(payload.subs)
    ? payload.subs.map((sub) => ({
        id: typeof sub.id === "string" && sub.id.trim() ? sub.id.trim() : nextSubIdFactory(),
        title: ensureString(sub.title, "subs.title"),
        status: ensureEnum(sub.status, TASK_STATUSES, "subs.status", "not-started"),
        complexity: ensureOptionalString(sub.complexity, "Medium"),
        risk: ensureOptionalString(sub.risk, "Medium"),
        files: Array.isArray(sub.files) ? sub.files.filter((item) => typeof item === "string" && item.trim()) : [],
        desc: ensureOptionalString(sub.desc),
        note: typeof sub.note === "string" ? sub.note.trim() : null,
      }))
    : [];

  return {
    id: typeof payload.id === "string" && payload.id.trim() ? payload.id.trim() : nextId(existingTasks, "T-", 3),
    title: ensureString(payload.title, "title"),
    desc: ensureOptionalString(payload.desc),
    status: ensureEnum(payload.status, TASK_STATUSES, "status", "not-started"),
    priority: ensureEnum(payload.priority, PRIORITIES, "priority", "medium"),
    deadline: ensureOptionalString(payload.deadline),
    assignee: ensureOptionalString(payload.assignee, "Unassigned"),
    mod: ensureOptionalString(payload.mod, "General"),
    files,
    subs,
  };
};

export const sanitizeTaskPatch = (payload) => {
  const patch = {};
  if (payload.title !== undefined) patch.title = ensureString(payload.title, "title");
  if (payload.desc !== undefined) patch.desc = ensureOptionalString(payload.desc);
  if (payload.deadline !== undefined) patch.deadline = ensureOptionalString(payload.deadline);
  if (payload.assignee !== undefined) patch.assignee = ensureOptionalString(payload.assignee, "Unassigned");
  if (payload.mod !== undefined) patch.mod = ensureOptionalString(payload.mod, "General");
  if (payload.status !== undefined) patch.status = ensureEnum(payload.status, TASK_STATUSES, "status", "not-started");
  if (payload.priority !== undefined) patch.priority = ensureEnum(payload.priority, PRIORITIES, "priority", "medium");
  if (payload.files !== undefined) patch.files = ensureArray(payload.files, "files").filter((item) => typeof item === "string" && item.trim());
  return patch;
};

export const sanitizeNotePayload = (payload, existingNotes) => ({
  id: typeof payload.id === "string" && payload.id.trim() ? payload.id.trim() : nextId(existingNotes, "N-", 2),
  file: ensureString(payload.file, "file"),
  line: Number.isFinite(Number(payload.line)) ? Number(payload.line) : 0,
  mod: ensureOptionalString(payload.mod, "General"),
  text: ensureString(payload.text, "text"),
  type: ensureEnum(payload.type, NOTE_TYPES, "type", "todo"),
  status: ensureEnum(payload.status, NOTE_STATUSES, "status", "open"),
  author: ensureOptionalString(payload.author, "Unknown"),
  time: ensureOptionalString(payload.time, "just now"),
  tasks: Array.isArray(payload.tasks) ? payload.tasks.filter((item) => typeof item === "string" && item.trim()) : [],
});

export const sanitizeNotePatch = (payload) => {
  const patch = {};
  if (payload.file !== undefined) patch.file = ensureString(payload.file, "file");
  if (payload.line !== undefined) patch.line = Number.isFinite(Number(payload.line)) ? Number(payload.line) : 0;
  if (payload.mod !== undefined) patch.mod = ensureOptionalString(payload.mod, "General");
  if (payload.text !== undefined) patch.text = ensureString(payload.text, "text");
  if (payload.type !== undefined) patch.type = ensureEnum(payload.type, NOTE_TYPES, "type", "todo");
  if (payload.status !== undefined) patch.status = ensureEnum(payload.status, NOTE_STATUSES, "status", "open");
  if (payload.author !== undefined) patch.author = ensureOptionalString(payload.author, "Unknown");
  if (payload.time !== undefined) patch.time = ensureOptionalString(payload.time, "just now");
  if (payload.tasks !== undefined) patch.tasks = ensureArray(payload.tasks, "tasks").filter((item) => typeof item === "string" && item.trim());
  return patch;
};

export const findById = (items, id) => items.find((item) => item.id === id) ?? null;
export const updateById = (items, id, updater) => {
  const index = items.findIndex((item) => item.id === id);
  if (index === -1) return null;
  items[index] = updater(items[index]);
  return items[index];
};

export const buildDashboard = (store, catalog) => {
  const totalTasks = store.tasks.length;
  const totalNotes = store.notes.length;
  const highRiskModules = catalog.modules.filter((module) => module.risk === "high").length;
  const activeTasks = store.tasks.filter((task) => task.status !== "done").length;

  return {
    stats: {
      totalTasks,
      totalNotes,
      activeTasks,
      highRiskModules,
      filesIndexed: catalog.files.length,
    },
    topTasks: store.tasks.slice(0, 3),
    latestNotes: store.notes.slice(0, 3),
    summary: `В проекте ${activeTasks} активных задач, ${totalNotes} заметок и ${highRiskModules} high-risk модулей.`,
  };
};

export const searchCatalog = (store, catalog, query) => {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const taskHits = store.tasks
    .filter((task) => [task.id, task.title, task.desc, task.mod, ...task.files].join(" ").toLowerCase().includes(q))
    .map((task) => ({ type: "task", id: task.id, title: task.title, meta: task.mod }));

  const noteHits = store.notes
    .filter((note) => [note.id, note.file, note.mod, note.text].join(" ").toLowerCase().includes(q))
    .map((note) => ({ type: "note", id: note.id, title: `${note.file}:${note.line}`, meta: note.text }));

  const fileHits = catalog.files
    .filter((file) => [file.name, file.mod, file.type, file.purpose, ...file.symbols, ...file.usedIn].join(" ").toLowerCase().includes(q))
    .map((file) => ({ type: "file", id: file.name, title: file.name, meta: file.purpose }));

  const moduleHits = catalog.modules
    .filter((module) => [module.name, module.risk].join(" ").toLowerCase().includes(q))
    .map((module) => ({ type: "module", id: module.name, title: module.name, meta: module.risk }));

  const codeHits = Object.entries(catalog.codeFiles).flatMap(([fileName, lines]) =>
    lines
      .filter((line) => line.code.toLowerCase().includes(q))
      .map((line) => ({ type: "code", id: `${fileName}:${line.n}`, title: `${fileName}:${line.n}`, meta: line.code.trim() })),
  );

  return [...taskHits, ...noteHits, ...fileHits, ...moduleHits, ...codeHits].slice(0, 50);
};
