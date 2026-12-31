/**
 * The stdio entry point: it answers the MCP handshake and `tools/list` over stdin/stdout, and stdout
 * carries nothing but newline-delimited JSON-RPC protocol messages (diagnostics go to stderr).
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TOOL_NAMES } from "../src/backend/mcp/tools.js";

const TSX = join("node_modules", ".bin", "tsx");

describe("MCP stdio server", () => {
  it("answers initialize and tools/list with only JSON-RPC on stdout", async () => {
    expect(existsSync(TSX)).toBe(true);
    const child = spawn(TSX, ["src/backend/mcp/index.ts"], {
      stdio: ["pipe", "pipe", "pipe"],
      env: { ...process.env, ELMSTEAD_VIEWER_URL: "" },
    });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk;
    });
    const send = (message: unknown) => child.stdin.write(`${JSON.stringify(message)}\n`);
    const waitFor = async (id: number, timeoutMs = 30_000): Promise<unknown> => {
      const started = Date.now();
      while (Date.now() - started < timeoutMs) {
        const line = stdout
          .split("\n")
          .filter(Boolean)
          .map((l) => {
            try {
              return JSON.parse(l) as { id?: number };
            } catch {
              return undefined;
            }
          })
          .find((m) => m && m.id === id);
        if (line) return line;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      throw new Error(`no reply for id ${id}; stdout=${stdout.slice(0, 500)} stderr=${stderr.slice(0, 500)}`);
    };
    try {
      send({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-06-18",
          capabilities: {},
          clientInfo: { name: "elmstead-test", version: "0.0.0" },
        },
      });
      const init = (await waitFor(1)) as { result?: { serverInfo?: { name?: string } } };
      expect(init.result?.serverInfo?.name).toBe("elmstead-viewer");
      send({ jsonrpc: "2.0", method: "notifications/initialized" });
      send({ jsonrpc: "2.0", id: 2, method: "tools/list" });
      const listed = (await waitFor(2)) as { result?: { tools?: { name: string }[] } };
      expect(listed.result?.tools?.map((t) => t.name).sort()).toEqual([...TOOL_NAMES].sort());
      const lines = stdout.split("\n").filter(Boolean);
      for (const line of lines) expect(() => JSON.parse(line)).not.toThrow();
    } finally {
      child.stdin.end();
      child.kill();
    }
  }, 60_000);
});
