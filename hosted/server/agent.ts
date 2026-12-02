/**
 * The OpenCode adapter: the only module that knows OpenCode. Sends a message, turns its event
 * stream into chat events, and reads a session's history back when it is reopened.
 */
import { createOpencodeClient, type OpencodeClient } from "@opencode-ai/sdk/v2";
import { progressStep } from "./progress.js";

/** What the chat page is sent while the agent works. */
export type ChatEvent =
  /** The agent's last message of a turn: the only text the homeowner sees. */
  | { type: "reply"; id: string; text: string }
  | { type: "step"; id: string; text: string }
  | { type: "error"; text: string }
  | { type: "idle" };

export interface HistoryEntry {
  role: "user" | "assistant";
  text: string;
}

/** Tools the homeowner's agent doesn't get: `question` needs a UI the chat doesn't have. */
const TOOLS_OFF = { question: false };

export class Agent {
  readonly client: OpencodeClient;
  private readonly roles = new Map<string, string>();
  private readonly stepped = new Set<string>();
  private readonly texts = new Map<string, string>();
  private stopped = false;
  /** The most recent text part this turn; the models narrate their work in earlier ones. */
  private last?: { id: string; text: string };

  constructor(
    baseUrl: string,
    readonly sessionID: string,
    private readonly onEvent: (e: ChatEvent) => void,
    /** Every event for this session, as OpenCode sent it, for the debug log. */
    private readonly onRaw: (raw: unknown) => void = () => undefined,
  ) {
    this.client = createOpencodeClient({ baseUrl });
  }

  static async createSession(baseUrl: string, title: string): Promise<string> {
    const c = createOpencodeClient({ baseUrl });
    const s = await c.session.create({ title });
    if (!s.data) throw new Error("OpenCode did not create a session");
    return s.data.id;
  }

  /** Listen to the server's events for this session until stop(). Reconnects if the stream drops. */
  async listen(): Promise<void> {
    while (!this.stopped) {
      try {
        const events = await this.client.event.subscribe();
        for await (const e of events.stream) {
          if (this.stopped) return;
          this.handle(e as { type: string; properties: Record<string, unknown> });
        }
      } catch (error) {
        if (this.stopped) return;
        console.error(`event stream for ${this.sessionID}: ${String(error)}`);
      }
      await new Promise((r) => setTimeout(r, 1000));
    }
  }

  stop(): void {
    this.stopped = true;
  }

  private handle(e: { type: string; properties: Record<string, unknown> }): void {
    const p = e.properties as {
      sessionID?: string;
      info?: { id: string; role: string; sessionID: string };
      part?: {
        id: string;
        messageID: string;
        sessionID: string;
        type: string;
        text?: string;
        tool?: string;
        state?: { status: string; input?: Record<string, unknown> };
      };
      messageID?: string;
      partID?: string;
      field?: string;
      delta?: string;
      error?: unknown;
    };
    const session = p.sessionID ?? p.info?.sessionID ?? p.part?.sessionID;
    if (session !== this.sessionID) return;
    this.onRaw(e);
    switch (e.type) {
      case "message.updated":
        if (p.info) this.roles.set(p.info.id, p.info.role);
        return;
      case "message.part.updated": {
        const part = p.part!;
        if (this.roles.get(part.messageID) === "user") return;
        if (part.type === "text" && typeof part.text === "string") {
          this.texts.set(part.id, part.text);
          this.last = { id: part.id, text: part.text };
        } else if (
          part.type === "tool" &&
          part.tool &&
          !this.stepped.has(part.id) &&
          part.state?.status !== "pending"
        ) {
          this.stepped.add(part.id);
          this.onEvent({
            type: "step",
            id: part.id,
            text: progressStep({ tool: part.tool, ...(part.state?.input ? { input: part.state.input } : {}) }),
          });
        }
        return;
      }
      case "message.part.delta": {
        if (p.field !== "text" || !p.partID || this.roles.get(p.messageID ?? "") === "user") return;
        if (!this.texts.has(p.partID) && this.roles.get(p.messageID ?? "") !== "assistant") return;
        const text = (this.texts.get(p.partID) ?? "") + (p.delta ?? "");
        this.texts.set(p.partID, text);
        this.last = { id: p.partID, text };
        return;
      }
      case "session.error":
        this.onEvent({ type: "error", text: "The assistant ran into a problem. Try again, or rephrase." });
        return;
      case "session.idle":
        if (this.last?.text.trim()) this.onEvent({ type: "reply", ...this.last });
        this.last = undefined;
        this.onEvent({ type: "idle" });
        return;
      default:
        return;
    }
  }

  /** Send the homeowner's message; replies arrive as events. */
  async send(text: string, files: { mime: string; url: string; filename: string }[] = []): Promise<void> {
    const r = await this.client.session.promptAsync({
      sessionID: this.sessionID,
      tools: TOOLS_OFF,
      parts: [{ type: "text", text }, ...files.map((f) => ({ type: "file" as const, ...f }))],
    });
    if (r.error) throw new Error(`OpenCode refused the message: ${JSON.stringify(r.error)}`);
  }

  async abort(): Promise<void> {
    await this.client.session.abort({ sessionID: this.sessionID });
  }

  /** The chat so far, as the homeowner saw it: each message they sent, and the agent's last text of each turn. */
  async history(): Promise<HistoryEntry[]> {
    const r = await this.client.session.messages({ sessionID: this.sessionID });
    const out: HistoryEntry[] = [];
    let reply: string | undefined;
    const flush = () => {
      if (reply) out.push({ role: "assistant", text: reply });
      reply = undefined;
    };
    for (const m of r.data ?? []) {
      const text = m.parts
        .filter((p) => p.type === "text" && !(p as { synthetic?: boolean }).synthetic)
        .map((p) => (p as { text: string }).text)
        .join("\n")
        .trim();
      if (m.info.role === "user") {
        flush();
        if (text) out.push({ role: "user", text: stripContext(text) });
      } else if (m.info.role === "assistant" && text) reply = text;
    }
    flush();
    return out;
  }
}

/** The note the server adds to a message about uploads, which the homeowner didn't write. */
export const CONTEXT_MARK = "\n\n[uploads]";
const stripContext = (text: string) => (text.includes(CONTEXT_MARK) ? text.slice(0, text.indexOf(CONTEXT_MARK)) : text);
