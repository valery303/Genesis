# FastAPI Backend

Backend переведён на `FastAPI + SQLite + SQLAlchemy`.

## Стек

- FastAPI
- SQLite (`backend/data/app.db`)
- SQLAlchemy ORM
- JWT auth
- Swagger / OpenAPI из коробки

## Запуск

```bash
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
npm run server
```

API поднимется на:

- `http://localhost:3001`
- Swagger UI: `http://localhost:3001/docs`
- ReDoc: `http://localhost:3001/redoc`

## Что есть

- сущности `users`, `projects`, `tasks`, `subtasks`, `notes`, `modules`, `project_files`, `activity_logs`
- сидирование из прежних JSON-файлов
- JWT login и роли `admin/backend/frontend/viewer`
- CRUD по задачам, подзадачам, заметкам, проектам
- activity log
- совместимые ручки `bootstrap`, `tasks`, `notes`, `dashboard`, `search`

## Тестовые пользователи

- `admin / admin123`
- `backend / backend123`
- `frontend / frontend123`
- `viewer / viewer123`

## Основные ручки

- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/bootstrap`
- `GET /api/dashboard`
- `GET /api/search?q=...`
- `GET/POST /api/projects`
- `GET/POST/PATCH/DELETE /api/tasks`
- `PATCH /api/tasks/{task_id}/status`
- `PATCH /api/tasks/{task_id}/priority`
- `POST /api/tasks/{task_id}/subtasks`
- `PATCH/DELETE /api/subtasks/{subtask_id}`
- `GET/POST/PATCH/DELETE /api/notes`
- `PATCH /api/notes/{note_id}/status`
- `GET /api/modules`
- `GET /api/files`
- `GET /api/files/{file_name}`
- `GET /api/code?file=...`
- `GET /api/activity`
- `POST /api/ai/breakdown` — LLM разбивает задачу на подзадачи с учётом файлов/модулей проекта
- `POST /api/ai/chat` — чат с AI-ассистентом в контексте проекта
- `GET /api/ai/search?q=...` — семантический поиск по задачам/заметкам/файлам (fallback на substring-поиск, если AI недоступен)

## AI-интеграция

Эндпоинты `/api/ai/*` поддерживают два провайдера, переключаемых переменной `AI_PROVIDER`:

- **`openrouter`** (по умолчанию) — облачный API, нужен ключ с https://openrouter.ai/keys. Модель по умолчанию — `qwen/qwen3-30b-a3b-instruct-2507`, выбрана после сравнения на реальных промптах проекта с `llama-3.3-70b-instruct` и `mistral-small-3.2-24b-instruct`: она оказалась одновременно самой дешёвой (~$0.0001-0.0002 за запрос) и давала наиболее конкретные, обоснованные ответы. Бесплатные модели (`:free`) на OpenRouter сейчас массово упираются в 429 (перегружен апстрим-провайдер) независимо от баланса аккаунта — используй платную модель, это стоит копейки.
- **`ollama`** (для локальной разработки без ключей) — бесплатно, без региональных ограничений, но заметно медленнее на слабом железе:
  1. Установи Ollama (https://ollama.com/download)
  2. Запусти сервер: `ollama serve` (или он уже фоном, если Ollama App запущен)
  3. Скачай модель: `ollama pull qwen2.5:1.5b`
  4. Поставь `AI_PROVIDER=ollama` в `backend/.env`

Без доступного провайдера `/api/ai/breakdown` и `/api/ai/chat` вернут 503, а `/api/ai/search` тихо откатится на обычный substring-поиск.

Код каждого провайдера изолирован в `backend/app/ai/providers/{ollama,openrouter}.py` за общим диспетчером в `backend/app/ai/client.py` — добавить нового провайдера означает просто добавить новый файл в `providers/` и зарегистрировать его в диспетчере.

## Деплой на Kodik (hosting)

Бэкенд отдаёт собранный фронтенд как статику (`dist/`) и слушает `$PORT`, так что для Kodik-хостинга это один сервис:

- **Framework**: FastAPI (Python)
- **Build command**: `pnpm install && pnpm build && pip install -r requirements.txt`
- **Start command**: `python -m backend.app.main` (эквивалент `npm run server`)
- **Port**: берётся из `$PORT` автоматически
- **Health check**: `GET /api/health`
- **Secrets** (задать в настройках приложения на Kodik, не коммитить в `.env`):
  - `AI_PROVIDER=openrouter`
  - `OPENROUTER_API_KEY=...`
  - `OPENROUTER_MODEL=...` (опционально, есть дефолт)
  - `CORS_ORIGINS` можно не задавать — фронтенд и бэкенд на одном origin
