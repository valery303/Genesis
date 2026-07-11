from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator


TaskStatus = Literal["not-started", "in-progress", "blocked", "review", "done"]
Priority = Literal["low", "medium", "high", "critical"]
NoteStatus = Literal["open", "needs-review", "resolved", "archived"]
NoteType = Literal["bug", "tech-debt", "refactor", "review", "todo"]
Role = Literal["admin", "backend", "frontend", "viewer"]
# Значения совпадают с сеткой специальностей в модалке «Профиль» на фронте.
Specialty = Literal["Frontend", "Backend", "Fullstack", "Analyst", "QA", "DevOps", "Design", "PM"]


class LoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    username: str
    full_name: str
    role: Role
    is_active: bool
    nickname: str = ""
    email: str = ""
    specialty: str = ""


class ProfileUpdate(BaseModel):
    nickname: str | None = Field(default=None, max_length=64)
    email: str | None = Field(default=None, max_length=255)
    specialty: Specialty | None = None

    @field_validator("email")
    @classmethod
    def _check_email(cls, value: str | None) -> str | None:
        if value is None:
            return value
        value = value.strip()
        if value and "@" not in value:
            raise ValueError("email должен содержать @")
        return value

    @field_validator("nickname")
    @classmethod
    def _strip_nickname(cls, value: str | None) -> str | None:
        return value.strip() if value is not None else value


class ProjectCreate(BaseModel):
    code: str = Field(min_length=2, max_length=32)
    name: str = Field(min_length=2, max_length=128)
    description: str = ""


class ProjectOut(ProjectCreate):
    id: int

    model_config = {"from_attributes": True}


class SubtaskBase(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    desc: str = ""
    status: TaskStatus = "not-started"
    complexity: str = "Medium"
    risk: str = "Medium"
    note: str | None = None
    files: list[str] = Field(default_factory=list)


class SubtaskCreate(SubtaskBase):
    pass


class SubtaskUpdate(BaseModel):
    title: str | None = None
    desc: str | None = None
    status: TaskStatus | None = None
    complexity: str | None = None
    risk: str | None = None
    note: str | None = None
    files: list[str] | None = None


class SubtaskOut(SubtaskBase):
    id: str


class TaskBase(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    desc: str = ""
    status: TaskStatus = "not-started"
    priority: Priority = "medium"
    deadline: str = ""
    assignee: str = ""
    mod: str = ""
    files: list[str] = Field(default_factory=list)


class TaskCreate(TaskBase):
    subs: list[SubtaskCreate] = Field(default_factory=list)
    project_code: str = "KODIK"


class TaskUpdate(BaseModel):
    title: str | None = None
    desc: str | None = None
    status: TaskStatus | None = None
    priority: Priority | None = None
    deadline: str | None = None
    assignee: str | None = None
    mod: str | None = None
    files: list[str] | None = None


class TaskOut(TaskBase):
    id: str
    subs: list[SubtaskOut] = Field(default_factory=list)


class NoteBase(BaseModel):
    file: str = Field(min_length=1, max_length=128)
    line: int = 0
    mod: str = ""
    text: str = Field(min_length=1)
    type: NoteType = "todo"
    status: NoteStatus = "open"
    author: str = ""
    time: str = "just now"
    tasks: list[str] = Field(default_factory=list)


class NoteCreate(NoteBase):
    project_code: str = "KODIK"


class NoteUpdate(BaseModel):
    file: str | None = None
    line: int | None = None
    mod: str | None = None
    text: str | None = None
    type: NoteType | None = None
    status: NoteStatus | None = None
    author: str | None = None
    time: str | None = None
    tasks: list[str] | None = None


class NoteOut(NoteBase):
    id: str
    authorHandle: str = ""
    authorRole: str = ""


class ActivityLogOut(BaseModel):
    id: int
    event_type: str
    entity_type: str
    entity_public_id: str
    message: str
    created_at: datetime
    actor_username: str | None = None


class ModuleOut(BaseModel):
    name: str
    files: int
    tasks: int
    notes: int
    risk: str
    changed: bool
    color: str
    bg: str


class ArchitectureEdgeOut(BaseModel):
    source: str
    target: str
    weight: int


class ArchitectureResponse(BaseModel):
    modules: list[ModuleOut]
    edges: list[ArchitectureEdgeOut]


class FileOut(BaseModel):
    name: str
    mod: str
    type: str
    tasks: int
    notes: int
    up: str
    risk: str
    purpose: str
    symbols: list[str]
    usedIn: list[str]


class CodeLineOut(BaseModel):
    n: int
    code: str
    kind: str


class CodeFileOut(BaseModel):
    file: str
    lines: list[CodeLineOut]


class DashboardStats(BaseModel):
    totalTasks: int
    totalNotes: int
    activeTasks: int
    highRiskModules: int
    filesIndexed: int


class DashboardOut(BaseModel):
    stats: DashboardStats
    topTasks: list[TaskOut]
    latestNotes: list[NoteOut]
    summary: str
    lastSyncedAt: datetime | None = None


class BootstrapResponse(BaseModel):
    tasks: list[TaskOut]
    notes: list[NoteOut]
    modules: list[ModuleOut]
    files: list[FileOut]
    codeFiles: dict[str, list[CodeLineOut]]
    aiSubtasks: list[str]
    dashboard: DashboardOut


class SyncResponse(BaseModel):
    filesIndexed: int
    modulesCount: int
    highRiskFiles: int
    scannedDir: str
    syncedAt: datetime


class SearchItemOut(BaseModel):
    type: str
    id: str
    title: str
    meta: str


class SearchResponse(BaseModel):
    query: str
    items: list[SearchItemOut]


class AIBreakdownRequest(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    desc: str = ""
    mod: str = ""
    project_code: str = "KODIK"


class AISubtaskSuggestion(BaseModel):
    title: str
    description: str = ""
    complexity: str = "Medium"
    risk: str = "Medium"
    files: list[str] = Field(default_factory=list)


class AIBreakdownResponse(BaseModel):
    subtasks: list[AISubtaskSuggestion]
    suggested_files: list[str] = Field(default_factory=list)
    priority: Priority = "medium"
    starting_point: str = ""
    source: Literal["ai", "fallback"] = "ai"


class AIChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    text: str


class AIChatRequest(BaseModel):
    message: str = Field(min_length=1)
    history: list[AIChatMessage] = Field(default_factory=list)
    context: str = ""


class AIChatResponse(BaseModel):
    reply: str


class AISearchItemOut(SearchItemOut):
    reason: str = ""


class AISearchResponse(BaseModel):
    query: str
    answer: str
    items: list[AISearchItemOut]
    source: Literal["ai", "fallback"] = "ai"
