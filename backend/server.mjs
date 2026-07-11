import { createServer } from "node:http";
import { readCatalog, readStore, writeStore } from "./lib/store.mjs";
import { readBody, sendJson, sendNoContent } from "./lib/http.mjs";
import {
  buildDashboard,
  findById,
  sanitizeNotePatch,
  sanitizeNotePayload,
  sanitizeTaskPatch,
  sanitizeTaskPayload,
  searchCatalog,
  updateById,
} from "./lib/domain.mjs";

const PORT = Number(process.env.PORT || 3001);

const withData = async () => {
  const [store, catalog] = await Promise.all([readStore(), readCatalog()]);
  return { store, catalog };
};

const decodeSegment = (value) => decodeURIComponent(value);

createServer(async (req, res) => {
  if (!req.url) return sendJson(res, 400, { error: "Missing URL" });
  if (req.method === "OPTIONS") return sendNoContent(res);

  const url = new URL(req.url, `http://${req.headers.host}`);
  const { pathname, searchParams } = url;

  try {
    if (req.method === "GET" && pathname === "/api/health") {
      return sendJson(res, 200, { ok: true, service: "kodikproject-backend" });
    }

    if (req.method === "GET" && pathname === "/api/bootstrap") {
      const { store, catalog } = await withData();
      return sendJson(res, 200, {
        ...store,
        ...catalog,
        dashboard: buildDashboard(store, catalog),
      });
    }

    if (req.method === "GET" && pathname === "/api/dashboard") {
      const { store, catalog } = await withData();
      return sendJson(res, 200, buildDashboard(store, catalog));
    }

    if (req.method === "GET" && pathname === "/api/search") {
      const { store, catalog } = await withData();
      const query = searchParams.get("q") ?? "";
      return sendJson(res, 200, { query, items: searchCatalog(store, catalog, query) });
    }

    if (req.method === "GET" && pathname === "/api/tasks") {
      const { store } = await withData();
      return sendJson(res, 200, store.tasks);
    }

    const taskMatch = pathname.match(/^\/api\/tasks\/([^/]+)$/);
    if (req.method === "GET" && taskMatch) {
      const { store } = await withData();
      const task = findById(store.tasks, decodeSegment(taskMatch[1]));
      return task ? sendJson(res, 200, task) : sendJson(res, 404, { error: "Task not found" });
    }

    if (req.method === "POST" && pathname === "/api/tasks") {
      const store = await readStore();
      const payload = await readBody(req);
      const task = sanitizeTaskPayload(payload, store.tasks);
      store.tasks.unshift(task);
      await writeStore(store);
      return sendJson(res, 201, task);
    }

    if (req.method === "PATCH" && taskMatch) {
      const store = await readStore();
      const payload = await readBody(req);
      const patch = sanitizeTaskPatch(payload);
      const updated = updateById(store.tasks, decodeSegment(taskMatch[1]), (task) => ({ ...task, ...patch }));
      if (!updated) return sendJson(res, 404, { error: "Task not found" });
      await writeStore(store);
      return sendJson(res, 200, updated);
    }

    const taskStatusMatch = pathname.match(/^\/api\/tasks\/([^/]+)\/status$/);
    if (req.method === "PATCH" && taskStatusMatch) {
      const store = await readStore();
      const body = await readBody(req);
      const patch = sanitizeTaskPatch({ status: body.status });
      const updated = updateById(store.tasks, decodeSegment(taskStatusMatch[1]), (task) => ({ ...task, ...patch }));
      if (!updated) return sendJson(res, 404, { error: "Task not found" });
      await writeStore(store);
      return sendJson(res, 200, updated);
    }

    const taskPriorityMatch = pathname.match(/^\/api\/tasks\/([^/]+)\/priority$/);
    if (req.method === "PATCH" && taskPriorityMatch) {
      const store = await readStore();
      const body = await readBody(req);
      const patch = sanitizeTaskPatch({ priority: body.priority });
      const updated = updateById(store.tasks, decodeSegment(taskPriorityMatch[1]), (task) => ({ ...task, ...patch }));
      if (!updated) return sendJson(res, 404, { error: "Task not found" });
      await writeStore(store);
      return sendJson(res, 200, updated);
    }

    if (req.method === "GET" && pathname === "/api/notes") {
      const { store } = await withData();
      return sendJson(res, 200, store.notes);
    }

    const noteMatch = pathname.match(/^\/api\/notes\/([^/]+)$/);
    if (req.method === "GET" && noteMatch) {
      const { store } = await withData();
      const note = findById(store.notes, decodeSegment(noteMatch[1]));
      return note ? sendJson(res, 200, note) : sendJson(res, 404, { error: "Note not found" });
    }

    if (req.method === "POST" && pathname === "/api/notes") {
      const store = await readStore();
      const payload = await readBody(req);
      const note = sanitizeNotePayload(payload, store.notes);
      store.notes.unshift(note);
      await writeStore(store);
      return sendJson(res, 201, note);
    }

    if (req.method === "PATCH" && noteMatch) {
      const store = await readStore();
      const payload = await readBody(req);
      const patch = sanitizeNotePatch(payload);
      const updated = updateById(store.notes, decodeSegment(noteMatch[1]), (note) => ({ ...note, ...patch }));
      if (!updated) return sendJson(res, 404, { error: "Note not found" });
      await writeStore(store);
      return sendJson(res, 200, updated);
    }

    const noteStatusMatch = pathname.match(/^\/api\/notes\/([^/]+)\/status$/);
    if (req.method === "PATCH" && noteStatusMatch) {
      const store = await readStore();
      const body = await readBody(req);
      const patch = sanitizeNotePatch({ status: body.status });
      const updated = updateById(store.notes, decodeSegment(noteStatusMatch[1]), (note) => ({ ...note, ...patch }));
      if (!updated) return sendJson(res, 404, { error: "Note not found" });
      await writeStore(store);
      return sendJson(res, 200, updated);
    }

    if (req.method === "GET" && pathname === "/api/modules") {
      const { catalog } = await withData();
      return sendJson(res, 200, catalog.modules);
    }

    if (req.method === "GET" && pathname === "/api/files") {
      const { catalog } = await withData();
      const moduleName = searchParams.get("module");
      const items = moduleName ? catalog.files.filter((file) => file.mod === moduleName) : catalog.files;
      return sendJson(res, 200, items);
    }

    const fileMatch = pathname.match(/^\/api\/files\/([^/]+)$/);
    if (req.method === "GET" && fileMatch) {
      const { catalog } = await withData();
      const file = catalog.files.find((item) => item.name === decodeSegment(fileMatch[1]));
      return file ? sendJson(res, 200, file) : sendJson(res, 404, { error: "File not found" });
    }

    if (req.method === "GET" && pathname === "/api/code") {
      const { catalog } = await withData();
      const fileName = searchParams.get("file") || "NotificationService.kt";
      const lines = catalog.codeFiles[fileName] ?? [];
      return sendJson(res, 200, { file: fileName, lines });
    }

    return sendJson(res, 404, { error: "Route not found" });
  } catch (error) {
    return sendJson(res, 500, {
      error: "Internal server error",
      detail: error instanceof Error ? error.message : String(error),
    });
  }
}).listen(PORT, () => {
  console.log(`API server listening on http://localhost:${PORT}`);
});
