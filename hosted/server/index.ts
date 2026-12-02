/**
 * The proof of concept's web server: the chat page and its API, on 127.0.0.1 only.
 *
 *   GET  /                              the chat page (web/)
 *   GET  /api/sessions                  earlier sessions, newest first
 *   POST /api/sessions                  start a session
 *   GET  /api/sessions/:id              open it: viewer URL, status, history, whether it is busy
 *   GET  /api/sessions/:id/events       server-sent events while the agent works
 *   POST /api/sessions/:id/messages     { text, uploads: [names] }
 *   POST /api/sessions/:id/uploads?name the file as the body
 *   POST /api/sessions/:id/stop         stop the current turn
 */
import { createReadStream, existsSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { basename, join } from "node:path";
import { HOSTED_DIR, loadConfig } from "./config.js";
import { Sessions } from "./sessions.js";

const config = loadConfig();
const sessions = new Sessions(config);
const WEB = join(HOSTED_DIR, "web");
const STATIC: Record<string, string> = {
  "/": "index.html",
  "/app.js": "app.js",
  "/style.css": "style.css",
};
const TYPES: Record<string, string> = { html: "text/html", js: "text/javascript", css: "text/css" };
const MAX_UPLOAD = 25 * 1024 * 1024;

function json(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}

async function body(req: IncomingMessage, limit: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > limit) throw new Error("too large");
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}

async function route(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? "/", "http://localhost");
  const file = STATIC[url.pathname];
  if (req.method === "GET" && file) {
    res.writeHead(200, { "content-type": TYPES[file.split(".").pop()!]!, "cache-control": "no-store" });
    createReadStream(join(WEB, file)).pipe(res);
    return;
  }
  if (url.pathname === "/api/sessions") {
    if (req.method === "GET") return json(res, 200, sessions.list());
    if (req.method === "POST") {
      const s = await sessions.create();
      return json(res, 201, { id: s.record.id });
    }
  }
  const m = /^\/api\/sessions\/([^/]+)(\/[a-z]+)?$/.exec(url.pathname);
  if (!m) return json(res, 404, { error: "not found" });
  const session = await sessions.get(m[1]!);
  if (!session) return json(res, 404, { error: "no such session" });
  const action = m[2] ?? "";
  if (req.method === "GET" && action === "") {
    return json(res, 200, {
      id: session.record.id,
      branch: session.record.branch,
      viewerUrl: session.viewerUrl,
      status: session.record.status ?? [],
      busy: session.busy,
      readsImages: config.llm.readsImages,
      history: await session.agent!.history(),
    });
  }
  if (req.method === "GET" && action === "/events") {
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive" });
    res.write(": connected\n\n");
    const off = session.subscribe((e) => res.write(`data: ${JSON.stringify(e)}\n\n`));
    const ping = setInterval(() => res.write(": ping\n\n"), 15_000);
    req.on("close", () => {
      clearInterval(ping);
      off();
    });
    return;
  }
  if (req.method === "POST" && action === "/messages") {
    const { text, uploads } = JSON.parse((await body(req, 1024 * 1024)).toString("utf8")) as {
      text?: unknown;
      uploads?: unknown;
    };
    if (typeof text !== "string" || !text.trim()) return json(res, 400, { error: "empty message" });
    const names = Array.isArray(uploads) ? uploads.filter((u): u is string => typeof u === "string") : [];
    try {
      await session.send(
        text,
        names.map((n) => basename(n)),
      );
    } catch (e) {
      return json(res, 409, { error: e instanceof Error ? e.message : String(e) });
    }
    return json(res, 202, { ok: true });
  }
  if (req.method === "POST" && action === "/uploads") {
    const name = basename(url.searchParams.get("name") ?? "").replace(/[^\w.\- ]/g, "_");
    if (!name || name.startsWith(".")) return json(res, 400, { error: "bad file name" });
    const data = await body(req, MAX_UPLOAD);
    const path = join(session.clone, "uploads", name);
    if (existsSync(path)) return json(res, 409, { error: "a file with that name is already uploaded" });
    writeFileSync(path, data);
    return json(res, 201, { name });
  }
  if (req.method === "POST" && action === "/stop") {
    await session.agent?.abort();
    return json(res, 200, { ok: true });
  }
  return json(res, 404, { error: "not found" });
}

const server = createServer((req, res) => {
  route(req, res).catch((e: unknown) => {
    console.error(e);
    if (!res.headersSent) json(res, 500, { error: "something went wrong on the server" });
    else res.end();
  });
});

server.listen(config.port, "127.0.0.1", () => {
  console.log(`elmstead hosted proof of concept: http://127.0.0.1:${config.port}/`);
  console.log(`sessions start from ${config.base} in ${config.repo}; model ${config.llm.model}`);
});

for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.on(signal, () => {
    sessions.closeAll();
    process.exit(0);
  });
