/**
 * Sessions: each one a clone of the repo on its own branch, with its own OpenCode server and viewer
 * dev server, all on 127.0.0.1. Proof of concept: no containers; see README.md.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { Agent, type ChatEvent } from "./agent.js";
import { HOSTED_DIR, type Config } from "./config.js";
import { changedSince, cloneSession, commitModels, fetchBack, git } from "./git.js";
import { checkModel, modelsTouched, type Status } from "./status.js";

export interface SessionRecord {
  id: string;
  branch: string;
  created: string;
  opencodeSession?: string;
  /** The first words of the first message, to tell sessions apart. */
  title?: string;
  status?: Status[];
}

/** What the chat page hears: the agent's events, plus the status after a turn. */
export type SessionEvent = ChatEvent | { type: "status"; status: Status[]; touched: string[] } | { type: "turn-start" };

const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const s = createServer();
    s.unref();
    s.on("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const port = (s.address() as { port: number }).port;
      s.close(() => resolve(port));
    });
  });

async function waitFor(url: string, what: string, ms = 90_000): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      const r = await fetch(url);
      if (r.status < 500) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`${what} did not start within ${ms / 1000} s`);
}

export class Session {
  readonly dir: string;
  readonly clone: string;
  private procs: ChildProcess[] = [];
  private listeners = new Set<(e: SessionEvent) => void>();
  agent?: Agent;
  viewerUrl?: string;
  busy = false;
  private turnStart = "HEAD";

  constructor(
    readonly config: Config,
    public record: SessionRecord,
  ) {
    this.dir = join(config.data, "sessions", record.id);
    this.clone = join(this.dir, "clone");
  }

  get running(): boolean {
    return this.agent !== undefined;
  }

  save(): void {
    writeFileSync(join(this.dir, "record.json"), `${JSON.stringify(this.record, null, 2)}\n`);
  }

  subscribe(listener: (e: SessionEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(e: SessionEvent): void {
    for (const l of this.listeners) l(e);
  }

  /** The OpenCode config for this session: the provider, the instructions, and edits only in models/. */
  private writeOpencodeConfig(): string {
    const { llm } = this.config;
    const images = llm.readsImages
      ? "Images they upload are attached to their message, and you can see them: read floor plans and photos for rooms, sizes and positions."
      : "You can't see images. If they upload a floor plan or photo, say so, and ask them to type the room names and sizes instead.";
    const instructions = join(this.dir, "instructions.md");
    writeFileSync(
      instructions,
      readFileSync(join(HOSTED_DIR, "instructions.md"), "utf8").replace("{{IMAGES}}", images),
    );
    const config = {
      $schema: "https://opencode.ai/config.json",
      autoupdate: false,
      share: "disabled",
      provider: {
        elmstead: {
          npm: "@ai-sdk/openai-compatible",
          name: "LLM",
          options: { baseURL: llm.baseUrl, apiKey: "{env:ELMSTEAD_LLM_API_KEY}" },
          models: {
            [llm.model]: {
              name: llm.model,
              attachment: llm.readsImages,
              modalities: { input: llm.readsImages ? ["text", "image"] : ["text"], output: ["text"] },
            },
          },
        },
      },
      model: `elmstead/${llm.model}`,
      instructions: [instructions],
      permission: {
        edit: { "*": "deny", "models/**": "allow" },
        bash: "allow",
        webfetch: "allow",
        external_directory: "deny",
      },
    };
    const path = join(this.dir, "opencode.json");
    writeFileSync(path, `${JSON.stringify(config, null, 2)}\n`);
    return path;
  }

  private start(cmd: string, args: string[], env: NodeJS.ProcessEnv, log: string): ChildProcess {
    const out = createWriteStream(join(this.dir, log), { flags: "a" });
    const p = spawn(cmd, args, { cwd: this.clone, env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
    p.stdout!.pipe(out);
    p.stderr!.pipe(out);
    this.procs.push(p);
    return p;
  }

  /** Start this session's OpenCode and viewer, if they aren't running, and listen to the agent. */
  async open(): Promise<void> {
    if (this.running) return;
    const oc = join(this.dir, "opencode");
    for (const d of ["config", "data", "state"]) mkdirSync(join(oc, d), { recursive: true });
    const [ocPort, viewerPort] = [await freePort(), await freePort()];
    this.start(
      join(HOSTED_DIR, "node_modules", ".bin", "opencode"),
      ["serve", "--hostname", "127.0.0.1", "--port", String(ocPort)],
      {
        ELMSTEAD_LLM_API_KEY: this.config.llm.apiKey,
        OPENCODE_CONFIG: this.writeOpencodeConfig(),
        OPENCODE_DISABLE_CLAUDE_CODE: "1",
        OPENCODE_DISABLE_AUTOUPDATE: "1",
        XDG_CONFIG_HOME: join(oc, "config"),
        XDG_DATA_HOME: join(oc, "data"),
        XDG_STATE_HOME: join(oc, "state"),
        // Shared by every session, so the provider package is downloaded once.
        XDG_CACHE_HOME: join(this.config.data, "opencode-cache"),
      },
      "opencode.log",
    );
    this.start(
      join(this.clone, "node_modules", ".bin", "vite"),
      [
        "--config",
        "src/frontend/vite/vite.config.ts",
        "--host",
        "127.0.0.1",
        "--port",
        String(viewerPort),
        "--strictPort",
      ],
      { ELMSTEAD_OUT_DIR: join(this.clone, "out") },
      "viewer.log",
    );
    const ocUrl = `http://127.0.0.1:${ocPort}`;
    await Promise.all([
      waitFor(`${ocUrl}/global/health`, "OpenCode"),
      waitFor(`http://127.0.0.1:${viewerPort}/`, "the viewer"),
    ]);
    this.viewerUrl = `http://127.0.0.1:${viewerPort}/?embed=1`;
    if (!this.record.opencodeSession) {
      this.record.opencodeSession = await Agent.createSession(ocUrl, `elmstead ${this.record.id}`);
      this.save();
    }
    const debug = createWriteStream(join(this.dir, "events.jsonl"), { flags: "a" });
    this.agent = new Agent(
      ocUrl,
      this.record.opencodeSession,
      (e) => {
        this.emit(e);
        if (e.type === "idle" && this.busy) void this.afterTurn();
      },
      (raw) => debug.write(`${JSON.stringify(raw)}\n`),
    );
    void this.agent.listen();
    // A model built before the session was closed is still in the clone's out/; nothing to rebuild.
  }

  async send(text: string, uploads: string[]): Promise<void> {
    if (!this.agent) throw new Error("session is not open");
    if (this.busy) throw new Error("the assistant is still working on the last message");
    this.busy = true;
    this.turnStart = await git(this.clone, "rev-parse", "HEAD");
    this.record.title ??= text.slice(0, 60);
    this.save();
    this.emit({ type: "turn-start" });
    const files: { mime: string; url: string; filename: string }[] = [];
    const notes: string[] = [];
    for (const name of uploads) {
      const path = join(this.clone, "uploads", name);
      if (!existsSync(path)) continue;
      const mime = mimeOf(name);
      notes.push(`uploads/${name}`);
      if (this.config.llm.readsImages && mime.startsWith("image/"))
        files.push({ mime, filename: name, url: `data:${mime};base64,${readFileSync(path).toString("base64")}` });
    }
    const context = notes.length ? `\n\n[uploads] They uploaded: ${notes.join(", ")}` : "";
    try {
      await this.agent.send(text + context, files);
    } catch (e) {
      this.busy = false;
      throw e;
    }
  }

  /** After a turn: commit what changed in models/, check what it touched, bring the branch back. */
  private async afterTurn(): Promise<void> {
    try {
      await commitModels(this.clone, "Session turn: model changes");
      const touched = modelsTouched(this.clone, await changedSince(this.clone, this.turnStart));
      const status = await Promise.all(touched.map((m) => checkModel(this.clone, m, this.dir)));
      if (status.length) {
        const kept = (this.record.status ?? []).filter((s) => !status.some((n) => n.model === s.model));
        this.record.status = [...kept, ...status];
        this.save();
      }
      await fetchBack(this.config.repo, this.clone, this.record.branch, join(this.dir, "handoff"));
      this.emit({ type: "status", status: this.record.status ?? [], touched: status.map((s) => s.name) });
    } catch (e) {
      console.error(`after turn in ${this.record.id}: ${String(e)}`);
      this.emit({ type: "error", text: "Your changes are kept, but the status could not be updated." });
    } finally {
      this.busy = false;
    }
  }

  close(): void {
    this.agent?.stop();
    this.agent = undefined;
    for (const p of this.procs) p.kill();
    this.procs = [];
  }
}

const MIME: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  pdf: "application/pdf",
};
export const mimeOf = (name: string) => MIME[name.split(".").pop()?.toLowerCase() ?? ""] ?? "application/octet-stream";

export class Sessions {
  private readonly open = new Map<string, Session>();

  constructor(private readonly config: Config) {
    mkdirSync(join(config.data, "sessions"), { recursive: true });
  }

  list(): SessionRecord[] {
    const root = join(this.config.data, "sessions");
    return readdirSync(root)
      .filter((id) => existsSync(join(root, id, "record.json")))
      .map((id) => JSON.parse(readFileSync(join(root, id, "record.json"), "utf8")) as SessionRecord)
      .sort((a, b) => b.created.localeCompare(a.created));
  }

  async create(): Promise<Session> {
    const id = randomBytes(16).toString("hex");
    const record: SessionRecord = { id, branch: `session/${id}`, created: new Date().toISOString() };
    const session = new Session(this.config, record);
    mkdirSync(session.dir, { recursive: true });
    await cloneSession(this.config.repo, this.config.base, session.clone, record.branch);
    session.save();
    this.open.set(id, session);
    return session;
  }

  /** A known session, opened if it isn't; undefined for an unknown id. */
  async get(id: string): Promise<Session | undefined> {
    if (!/^[0-9a-f]{32}$/.test(id)) return undefined;
    let session = this.open.get(id);
    if (!session) {
      const file = join(this.config.data, "sessions", id, "record.json");
      if (!existsSync(file)) return undefined;
      session = new Session(this.config, JSON.parse(readFileSync(file, "utf8")) as SessionRecord);
      this.open.set(id, session);
    }
    await session.open();
    return session;
  }

  closeAll(): void {
    for (const s of this.open.values()) s.close();
  }
}
