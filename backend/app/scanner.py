from __future__ import annotations

import re
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path


IGNORE_DIRS = {
    "node_modules", ".git", "dist", "build", "__pycache__", ".venv", "venv",
    ".next", ".turbo", ".pytest_cache", "coverage", ".mypy_cache", "target",
    ".idea", ".vscode",
}
IGNORE_SUFFIXES = (".lock", ".map", ".min.js", ".pyc", ".db", ".sqlite", ".sqlite3")
MAX_FILE_BYTES = 512_000
MAX_FILES_SCANNED = 500
MAX_CODE_LINES_STORED = 2000

LANGUAGE_BY_SUFFIX = {
    ".py": "Python", ".ts": "TypeScript", ".tsx": "TypeScript", ".js": "JavaScript",
    ".jsx": "JavaScript", ".json": "JSON", ".md": "Markdown", ".css": "CSS",
    ".html": "HTML", ".kt": "Kotlin", ".java": "Java", ".go": "Go", ".rs": "Rust",
    ".rb": "Ruby", ".yml": "YAML", ".yaml": "YAML", ".sql": "SQL", ".sh": "Shell",
    ".mjs": "JavaScript", ".c": "C", ".cpp": "C++", ".cs": "C#",
}

_TS_PATTERNS = [
    re.compile(r"^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+(\w+)"),
    re.compile(r"^\s*(?:export\s+)?(?:default\s+)?class\s+(\w+)"),
    re.compile(r"^\s*export\s+(?:const|function)\s+(\w+)"),
]
_PY_PATTERNS = [
    re.compile(r"^\s*(?:async\s+)?def\s+(\w+)"),
    re.compile(r"^\s*class\s+(\w+)"),
]
_JVM_PATTERNS = [
    re.compile(r"^\s*(?:private\s+|public\s+|internal\s+)?(?:suspend\s+)?fun\s+(\w+)"),
    re.compile(r"^\s*(?:private\s+|public\s+)?class\s+(\w+)"),
]

SYMBOL_PATTERNS: dict[str, list[re.Pattern]] = {
    ".py": _PY_PATTERNS,
    ".ts": _TS_PATTERNS, ".tsx": _TS_PATTERNS, ".js": _TS_PATTERNS, ".jsx": _TS_PATTERNS, ".mjs": _TS_PATTERNS,
    ".kt": _JVM_PATTERNS, ".java": _JVM_PATTERNS,
}

_TODO_PATTERN = re.compile(r"\b(TODO|FIXME|HACK|XXX)\b")
_COMMENT_PREFIXES = ("#", "//", "*", "/*", "'''", '"""')


@dataclass
class ScannedFile:
    name: str
    module: str
    file_type: str
    purpose: str
    risk: str
    symbols: list[str]
    used_in: list[str] = field(default_factory=list)
    code_lines: list[dict] = field(default_factory=list)
    updated_label: str = ""
    changed_recently: bool = False


def _format_mtime(mtime: float) -> str:
    if not mtime:
        return ""
    return datetime.fromtimestamp(mtime).strftime("%d.%m %H:%M")


def _guess_purpose(path: Path, lines: list[str]) -> str:
    for line in lines[:8]:
        stripped = line.strip().lstrip("#/*\"'").strip()
        if not stripped:
            continue
        if stripped.startswith(("import ", "from ", "require(", "package ", "using ", "#!", "<?xml")):
            continue
        return stripped[:160]
    module = path.parent.name or "root"
    return f"{LANGUAGE_BY_SUFFIX.get(path.suffix, path.suffix.lstrip('.').upper() or 'Файл')} файл в модуле {module}"


def _is_ignored(rel_parts: tuple[str, ...]) -> bool:
    return any(part in IGNORE_DIRS for part in rel_parts)


def scan_directory(root: Path) -> list[ScannedFile]:
    """Walk root and extract a real (if shallow) picture of files/modules/symbols.

    Best-effort: regex-based symbol extraction, not a real parser. Good enough to
    replace fixed demo data with something that reflects whatever the user actually
    dropped into the pseudo-IDE folder.
    """
    if not root.is_dir():
        return []

    candidates: list[Path] = []
    for p in root.rglob("*"):
        if not p.is_file():
            continue
        rel = p.relative_to(root)
        if _is_ignored(rel.parts):
            continue
        if p.name.endswith(IGNORE_SUFFIXES):
            continue
        try:
            if p.stat().st_size > MAX_FILE_BYTES:
                continue
        except OSError:
            continue
        candidates.append(p)
        if len(candidates) >= MAX_FILES_SCANNED:
            break

    now = datetime.now().timestamp()
    results: list[ScannedFile] = []
    contents_by_name: dict[str, str] = {}

    for p in candidates:
        try:
            text = p.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue
        lines = text.splitlines()
        rel = p.relative_to(root)
        rel_str = str(rel).replace("\\", "/")
        module = rel.parts[0] if len(rel.parts) > 1 else "root"
        patterns = SYMBOL_PATTERNS.get(p.suffix, [])

        symbols: list[str] = []
        code_lines: list[dict] = []
        todo_count = 0
        for i, line in enumerate(lines[:MAX_CODE_LINES_STORED], start=1):
            kind = "comment" if line.strip().startswith(_COMMENT_PREFIXES) else "normal"
            code_lines.append({"n": i, "code": line, "kind": kind})
            if _TODO_PATTERN.search(line):
                todo_count += 1
            for pattern in patterns:
                m = pattern.match(line)
                if m and m.group(1) not in symbols:
                    symbols.append(m.group(1))

        risk = "High" if todo_count >= 3 else "Medium" if todo_count >= 1 else "Low"
        try:
            mtime = p.stat().st_mtime
        except OSError:
            mtime = 0

        results.append(
            ScannedFile(
                name=rel_str,
                module=module,
                file_type=LANGUAGE_BY_SUFFIX.get(p.suffix, p.suffix.lstrip(".").upper() or "Other"),
                purpose=_guess_purpose(p, lines),
                risk=risk,
                symbols=symbols[:12],
                code_lines=code_lines,
                updated_label=_format_mtime(mtime),
                changed_recently=bool(mtime and now - mtime < 86400),
            )
        )
        contents_by_name[rel_str] = text

    for r in results:
        stem = Path(r.name).stem
        if not stem or len(stem) < 3:
            continue
        used_in = [
            other.name
            for other in results
            if other.name != r.name and stem in contents_by_name[other.name]
        ]
        r.used_in = used_in[:8]

    return results
