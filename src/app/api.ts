import type { Note, NoteStatus, Priority, SubTask, Task, TaskStatus } from "./components/kit";

export interface ModuleInfo {
  name: string;
  files: number;
  tasks: number;
  notes: number;
  risk: string;
  changed: boolean;
  color: string;
  bg: string;
}

export interface FileInfo {
  name: string;
  mod: string;
  type: string;
  tasks: number;
  notes: number;
  up: string;
  risk: string;
  purpose: string;
  symbols: string[];
  usedIn: string[];
}

export interface CodeLine {
  n: number;
  code: string;
  kind: "normal" | "comment";
}

export interface CodeFile {
  file: string;
  lines: CodeLine[];
}

export interface DashboardStats {
  totalTasks: number;
  totalNotes: number;
  activeTasks: number;
  highRiskModules: number;
  filesIndexed: number;
}

export interface DashboardInfo {
  stats: DashboardStats;
  topTasks: Task[];
  latestNotes: Note[];
  summary: string;
  lastSyncedAt: string | null;
}

export interface SyncResponse {
  filesIndexed: number;
  modulesCount: number;
  highRiskFiles: number;
  scannedDir: string;
  syncedAt: string;
}

export interface ArchitectureEdge {
  source: string;
  target: string;
  weight: number;
}

export interface ArchitectureResponse {
  modules: ModuleInfo[];
  edges: ArchitectureEdge[];
}

export interface ActivityLogEntry {
  id: number;
  event_type: string;
  entity_type: string;
  entity_public_id: string;
  message: string;
  created_at: string;
  actor_username: string | null;
}

interface BootstrapResponse {
  tasks: Task[];
  notes: Note[];
  modules: ModuleInfo[];
  files: FileInfo[];
  dashboard: DashboardInfo;
}

export interface AISubtaskSuggestion {
  title: string;
  description: string;
  complexity: string;
  risk: string;
  files: string[];
}

export interface AIBreakdownResponse {
  subtasks: AISubtaskSuggestion[];
  suggested_files: string[];
  priority: Priority;
  starting_point: string;
  source: "ai" | "fallback";
}

export interface AIChatMessage {
  role: "user" | "assistant";
  text: string;
}

export interface AIChatResponse {
  reply: string;
}

export interface AISearchItem {
  type: "task" | "note" | "file";
  id: string;
  title: string;
  meta: string;
  reason: string;
}

export interface AISearchResponse {
  query: string;
  answer: string;
  items: AISearchItem[];
  source: "ai" | "fallback";
}

export interface AuthUser {
  username: string;
  full_name: string;
  role: "admin" | "backend" | "frontend" | "viewer";
  is_active: boolean;
  nickname: string;
  email: string;
  specialty: string;
}

export interface ProfileUpdate {
  nickname?: string;
  email?: string;
  specialty?: string;
}

interface LoginResponse {
  access_token: string;
  token_type: string;
}

const TOKEN_KEY = "kodik.auth.token";

let authToken = typeof window !== "undefined" ? window.localStorage.getItem(TOKEN_KEY) : null;

async function request<T>(input: string, init?: RequestInit): Promise<T> {
  const response = await fetch(input, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...(init?.headers || {}),
    },
  });

  if (!response.ok) {
    const payload = await response.text();
    throw new Error(payload || `Request failed with ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export const api = {
  getToken: () => authToken,
  setToken: (token: string) => {
    authToken = token;
    if (typeof window !== "undefined") {
      window.localStorage.setItem(TOKEN_KEY, token);
    }
  },
  clearToken: () => {
    authToken = null;
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(TOKEN_KEY);
    }
  },
  login: async (username: string, password: string) => {
    const response = await request<LoginResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
    api.setToken(response.access_token);
    return response;
  },
  me: () => request<AuthUser>("/api/auth/me"),
  updateProfile: (payload: ProfileUpdate) =>
    request<AuthUser>("/api/auth/me", { method: "PATCH", body: JSON.stringify(payload) }),
  bootstrap: () => request<BootstrapResponse>("/api/bootstrap"),
  createTask: (task: Task) =>
    request<Task>("/api/tasks", { method: "POST", body: JSON.stringify(task) }),
  createNote: (note: Note) =>
    request<Note>("/api/notes", { method: "POST", body: JSON.stringify(note) }),
  updateTaskStatus: (id: string, status: TaskStatus) =>
    request<Task>(`/api/tasks/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
  updateTaskPriority: (id: string, priority: Priority) =>
    request<Task>(`/api/tasks/${id}/priority`, { method: "PATCH", body: JSON.stringify({ priority }) }),
  updateNoteStatus: (id: string, status: NoteStatus) =>
    request<Note>(`/api/notes/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
  updateSubtaskStatus: (id: string, status: TaskStatus) =>
    request<SubTask>(`/api/subtasks/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }),
  aiBreakdown: (title: string, desc = "", mod = "") =>
    request<AIBreakdownResponse>("/api/ai/breakdown", {
      method: "POST",
      body: JSON.stringify({ title, desc, mod }),
    }),
  aiChat: (message: string, history: AIChatMessage[], context: string) =>
    request<AIChatResponse>("/api/ai/chat", {
      method: "POST",
      body: JSON.stringify({ message, history, context }),
    }),
  aiSearch: (query: string) =>
    request<AISearchResponse>(`/api/ai/search?q=${encodeURIComponent(query)}`),
  getCode: (file: string) =>
    request<CodeFile>(`/api/code?file=${encodeURIComponent(file)}`),
  sync: () => request<SyncResponse>("/api/sync", { method: "POST" }),
  listActivity: () => request<ActivityLogEntry[]>("/api/activity"),
  getArchitecture: () => request<ArchitectureResponse>("/api/architecture"),
};
