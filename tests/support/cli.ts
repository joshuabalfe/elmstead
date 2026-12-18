/** What the CLI tests share: running the CLI in a subprocess against a temporary out/ folder. */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, vi } from "vitest";
import { runCli, type CliDeps } from "../../src/backend/cli/run.js";

export const ROOT = fileURLToPath(new URL("../..", import.meta.url));
export const CLI = join(ROOT, "src/backend/cli/index.ts");
/** tsx by absolute URL, so a run in another working directory (a temporary project) finds it too. */
const TSX = import.meta.resolve("tsx");
/** Temp directories to remove after each test. */
export const dirs: string[] = [];

export interface Result {
  status: number | null;
  stdout: string;
  stderr: string;
  out: string;
  files: string[];
}

export function run(args: string[], env: Record<string, string> = {}, cwd: string = ROOT): Result {
  const out = mkdtempSync(join(tmpdir(), "elmstead-cli-"));
  dirs.push(out);
  const r = spawnSync(process.execPath, ["--import", TSX, CLI, ...args], {
    cwd,
    encoding: "utf8",
    timeout: 120_000,
    env: { ...process.env, ELMSTEAD_OUT_DIR: out, ...env },
  });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, out, files: readdirSync(out).sort() };
}

/** What a stubbed 3D render was asked for. */
export interface RenderCall {
  name: string;
  out: string;
  diff: boolean;
}

export interface InProcessResult extends Result {
  /** Each 3D render asked for, in order; the stub draws nothing. */
  renders: RenderCall[];
}

/** A temporary out/ folder, removed after the test. Pass it to several runs to share their outputs. */
export function tempOut(): string {
  const out = mkdtempSync(join(tmpdir(), "elmstead-cli-"));
  dirs.push(out);
  return out;
}

/**
 * Run the CLI in this process, as `run` does in a subprocess, but without the IfcOpenShell check and
 * the browser: the IFC is still written, the 3D render is recorded rather than drawn. For what the
 * CLI decides (checks, constraints, what it writes and what it warns of); the real checks and render
 * are tested in cli.test.ts and ifc-validator.test.ts.
 */
export async function runHere(
  args: string[],
  out = tempOut(),
  override: Partial<CliDeps> = {},
): Promise<InProcessResult> {
  const stdout: string[] = [];
  const stderr: string[] = [];
  const renders: RenderCall[] = [];
  const deps: CliDeps = {
    verifyIfc: async () => [],
    render3d: async (name, outDir, { diff = false } = {}) => {
      renders.push({ name, out: outDir, diff });
      return { written: [], issues: [] };
    },
    ...override,
  };
  const status = await runCli(args, { out, log: (l) => stdout.push(l), error: (l) => stderr.push(l) }, deps);
  const lines = (l: string[]) => l.map((x) => `${x}\n`).join("");
  return { status, stdout: lines(stdout), stderr: lines(stderr), out, files: readdirSync(out).sort(), renders };
}

export const output = (r: Result): string => r.stdout + r.stderr;

/** Call once at the top of a test file: long timeouts for the subprocesses, and temp dirs removed after each test. */
export function useCli() {
  // These tests spawn tsx subprocesses; under the full suite's WebGL tests they can exceed the
  // 5 s default even though the subprocess itself has a 120 s limit.
  vi.setConfig({ testTimeout: 120_000 });
  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });
}
