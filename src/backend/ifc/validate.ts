import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import type { Issue } from "../checks/issue.js";
import { PROJECT_ROOT } from "../root.js";

export interface IfcValidation {
  issues: Issue[];
  errors: number;
  warnings: number;
  /** The SHA-256 (hex) of the bytes the validator checked, when it said so: the file may change on disk meanwhile. */
  sha256?: string;
}

const ValidatorLineSchema = z.object({
  /** The file the line is about; the validator names it on every line, and a single-file run may omit it. */
  file: z.string().optional(),
  level: z.string().optional(),
  id: z.string().nullish(),
  entity: z.string().nullish(),
  message: z.string().optional(),
  errors: z.number().optional(),
  warnings: z.number().optional(),
  /** On a summary: the digest of the bytes that were validated, absent when the file could not be read. */
  sha256: z.string().optional(),
});
type ValidatorLine = z.infer<typeof ValidatorLineSchema>;

const stderrTail = (stderr: string): string => stderr.trim().split("\n").slice(-5).join(" | ");

/** One stdout line as a typed validator line, or the message explaining why it is malformed. */
function parseValidatorLine(raw: string): { line: ValidatorLine } | { malformed: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { malformed: `validator output is not JSON: ${raw}` };
  }
  const result = ValidatorLineSchema.safeParse(parsed);
  return result.success ? { line: result.data } : { malformed: `validator line has an unexpected shape: ${raw}` };
}

/** What one file's lines added up to, before the exit status is considered. */
interface FileOutput {
  issues: Issue[];
  summary?: { errors: number; warnings: number; sha256?: string };
  malformed: number;
}

const emptyOutput = (): FileOutput => ({ issues: [], malformed: 0 });

/** Add one parsed line, a finding or the summary, to a file's output. */
function addLine(out: FileOutput, line: ValidatorLine): void {
  if (line.level === "SUMMARY") {
    out.summary = {
      errors: line.errors ?? 0,
      warnings: line.warnings ?? 0,
      ...(line.sha256 !== undefined ? { sha256: line.sha256 } : {}),
    };
    return;
  }
  const where = line.entity ? `${line.entity}: ` : "";
  out.issues.push({
    level: line.level === "ERROR" ? "ERROR" : "WARNING",
    ...(line.id ? { id: line.id } : {}),
    message: `ifc: ${where}${line.message ?? ""}`,
  });
}

/** One file's output as its validation; `status` is null when a signal killed the validator. */
function fileResult(ifcPath: string, out: FileOutput, stderr: string, status: number | null): IfcValidation {
  const { issues, summary, malformed } = out;
  const tail = stderrTail(stderr);
  if (!summary) {
    const issue: Issue = { level: "ERROR", id: ifcPath, message: `validator crashed (exit ${status}): ${tail}` };
    return {
      issues: [...issues, issue],
      errors: issues.filter((i) => i.level === "ERROR").length + 1,
      warnings: issues.filter((i) => i.level === "WARNING").length,
    };
  }
  if (status !== 0 && status !== 1) {
    issues.push({ level: "ERROR", id: ifcPath, message: `validator exited with status ${status}: ${tail}` });
    return { issues, errors: summary.errors + malformed + 1, warnings: summary.warnings };
  }
  // Exit 1 with a summary is normal: the summary already counts the findings.
  return {
    issues,
    errors: summary.errors + malformed,
    warnings: summary.warnings,
    ...(summary.sha256 !== undefined ? { sha256: summary.sha256 } : {}),
  };
}

/**
 * The collected output of one run over `ifcPaths`, as one validation per path, in order. A line names
 * its file; a line that names none belongs to the only file when there is one. A line no file claims
 * is reported against every file, so it is never lost.
 */
function parseOutput(
  ifcPaths: readonly string[],
  stdout: string,
  stderr: string,
  status: number | null,
): IfcValidation[] {
  const outputs = new Map(ifcPaths.map((p) => [p, emptyOutput()]));
  const unclaimed: Issue[] = [];
  let unclaimedMalformed = 0;
  const only = ifcPaths.length === 1 ? ifcPaths[0] : undefined;
  for (const raw of stdout.split("\n")) {
    if (!raw.trim()) continue;
    const parsed = parseValidatorLine(raw);
    if ("malformed" in parsed) {
      const target = only !== undefined ? outputs.get(only)! : undefined;
      if (target) {
        target.malformed++;
        target.issues.push({ level: "ERROR", id: only!, message: parsed.malformed });
      } else {
        unclaimedMalformed++;
        unclaimed.push({ level: "ERROR", message: parsed.malformed });
      }
      continue;
    }
    const { line } = parsed;
    const file = line.file ?? only;
    const target = file !== undefined ? outputs.get(file) : undefined;
    if (!target) {
      unclaimedMalformed++;
      unclaimed.push({ level: "ERROR", message: `validator line names no file it was given: ${raw}` });
      continue;
    }
    addLine(target, line);
  }
  return ifcPaths.map((p) => {
    const out = outputs.get(p)!;
    out.issues.push(...unclaimed.map((i) => ({ ...i, id: p })));
    out.malformed += unclaimedMalformed;
    return fileResult(p, out, stderr, status);
  });
}

/** `uv run validator/validate.py` on `args`, from the project root. */
const spawnValidator = (args: readonly string[]): ChildProcessWithoutNullStreams =>
  spawn("uv", ["run", "--quiet", join(PROJECT_ROOT, "validator/validate.py"), ...args], { cwd: PROJECT_ROOT });

/** The ERROR for a file when uv could not be started. */
function notRun(ifcPath: string, e: NodeJS.ErrnoException): IfcValidation {
  const hint = e.code === "ENOENT" ? " — install it with: brew install uv" : "";
  return { issues: [{ level: "ERROR", id: ifcPath, message: `could not run uv${hint}` }], errors: 1, warnings: 0 };
}

/**
 * Runs validator/validate.py (IfcOpenShell) through uv once over every path, and maps its JSON lines
 * to one validation per path, in order.
 */
export function validateIfcs(ifcPaths: readonly string[]): Promise<IfcValidation[]> {
  if (ifcPaths.length === 0) return Promise.resolve([]);
  return new Promise((resolve) => {
    const child = spawnValidator(ifcPaths);
    let stdout = "";
    let stderr = "";
    let settled = false;
    const done = (v: IfcValidation[]) => {
      if (settled) return;
      settled = true;
      resolve(v);
    };
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (d: string) => (stdout += d));
    child.stderr.on("data", (d: string) => (stderr += d));
    child.on("error", (e) => done(ifcPaths.map((p) => notRun(p, e))));
    child.on("close", (status) => done(parseOutput(ifcPaths, stdout, stderr, status)));
  });
}

/** Runs validator/validate.py (IfcOpenShell) through uv on one file and maps its JSON lines to Issues. */
export async function validateIfc(ifcPath: string): Promise<IfcValidation> {
  return (await validateIfcs([ifcPath]))[0]!;
}

/** The most long-lived validators a process keeps: more than this does not make a build's IFCs faster. The docs say the same figure. */
export const MAX_VALIDATORS = 4;

/** How many long-lived validators the process's pool may keep: at most `MAX_VALIDATORS`, and half the cores. */
export const VALIDATOR_WORKERS = Math.max(1, Math.min(MAX_VALIDATORS, Math.floor(availableParallelism() / 2)));

/** A file sent to a worker, waiting for its summary. */
interface InFlight {
  path: string;
  out: FileOutput;
  resolve: (v: IfcValidation) => void;
}

/** What starts a long-lived validator: `uv run validator/validate.py --stdin` unless a test says otherwise. */
export type StartValidator = () => ChildProcessWithoutNullStreams;

/** Keep this much of a worker's stderr, for the crash message. */
const STDERR_KEEP = 16_384;

/**
 * One long-lived validator (`validate.py --stdin`): paths are written to it one per line and each is
 * answered when its summary line arrives, in the order sent. Starting Python, loading IfcOpenShell
 * and preparing the EXPRESS rules happen once, not once per file. While it has nothing to do it does
 * not keep the process alive, and it exits when the process does (its stdin closes).
 */
class ValidatorWorker {
  private child: ChildProcessWithoutNullStreams | undefined;
  private inFlight: InFlight[] = [];
  private partial = "";
  private stderr = "";

  constructor(private readonly start: StartValidator) {}

  /** How many files it has been sent and not answered. */
  get load(): number {
    return this.inFlight.length;
  }

  validate(path: string): Promise<IfcValidation> {
    if (/[\r\n]/.test(path))
      return Promise.resolve({
        issues: [{ level: "ERROR", id: path, message: "cannot validate a path with a line break" }],
        errors: 1,
        warnings: 0,
      });
    return new Promise((resolve) => this.send({ path, out: emptyOutput(), resolve }));
  }

  /** Write a file's path to the validator, starting one when there is none. */
  private send(f: InFlight): void {
    const child = this.spawn();
    this.inFlight.push(f);
    this.hold(true);
    child.stdin.write(`${f.path}\n`);
  }

  private spawn(): ChildProcessWithoutNullStreams {
    if (this.child) return this.child;
    const child = this.start();
    this.child = child;
    this.partial = "";
    this.stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (d: string) => {
      const lines = (this.partial + d).split("\n");
      this.partial = lines.pop()!;
      for (const raw of lines) this.onLine(raw);
    });
    child.stderr.on("data", (d: string) => (this.stderr = (this.stderr + d).slice(-STDERR_KEEP)));
    child.stdin.on("error", () => {}); // a validator that died is reported by "close"
    child.on("error", (e) => this.end(child, (f) => notRun(f.path, e), false));
    child.on("close", (status) => this.end(child, (f) => fileResult(f.path, f.out, this.stderr, status), true));
    return child;
  }

  /** A line of output, which belongs to the oldest file not yet answered. */
  private onLine(raw: string): void {
    if (!raw.trim()) return;
    const head = this.inFlight[0];
    if (!head) return; // nothing was asked: output after the last summary has no file to go to
    const parsed = parseValidatorLine(raw);
    if ("malformed" in parsed) {
      head.out.malformed++;
      head.out.issues.push({ level: "ERROR", id: head.path, message: parsed.malformed });
      return;
    }
    const { line } = parsed;
    if (line.file !== undefined && line.file !== head.path) {
      head.out.malformed++;
      head.out.issues.push({ level: "ERROR", id: head.path, message: `validator line is for another file: ${raw}` });
      return;
    }
    addLine(head.out, line);
    if (line.level !== "SUMMARY") return;
    this.inFlight.shift();
    head.resolve(fileResult(head.path, head.out, this.stderr, 0));
    if (this.inFlight.length === 0) this.hold(false);
  }

  /**
   * The validator ended. When it died (`retry`), only the file it was on is answered, as crashed: the
   * files queued behind it were never started, so they go to a new validator, and one bad IFC cannot
   * fail another model's build. When it could not start, every waiting file is answered.
   */
  private end(child: ChildProcessWithoutNullStreams, answer: (f: InFlight) => IfcValidation, retry: boolean): void {
    if (this.child !== child) return; // an earlier validator, already answered for
    if (this.partial.trim()) this.onLine(this.partial);
    this.partial = "";
    this.child = undefined;
    const waiting = this.inFlight.splice(0);
    if (!retry) {
      for (const f of waiting) f.resolve(answer(f));
      return;
    }
    const [head, ...queued] = waiting;
    if (head) head.resolve(answer(head));
    for (const f of queued) this.send({ ...f, out: emptyOutput() });
  }

  /** Keep the process alive while files are waiting, and let it exit while none are. */
  private hold(busy: boolean): void {
    const c = this.child;
    if (!c) return;
    // Cast: at runtime the child and its three pipes all have ref and unref, but Node's typings give the
    // pipes only the stream types (Writable, Readable), which do not declare them.
    for (const h of [c, c.stdin, c.stdout, c.stderr] as { ref?: () => void; unref?: () => void }[]) {
      if (busy) h.ref?.();
      else h.unref?.();
    }
  }
}

/**
 * Up to `size` long-lived validators. A file goes to an idle worker, starting one while there are
 * fewer than `size`, or else to the one with the fewest files waiting.
 */
export function createValidatorPool(
  size = VALIDATOR_WORKERS,
  start: StartValidator = () => spawnValidator(["--stdin"]),
): (path: string) => Promise<IfcValidation> {
  const workers: ValidatorWorker[] = [];
  return (path) => {
    let worker = workers.find((w) => w.load === 0);
    if (!worker && workers.length < size) workers.push((worker = new ValidatorWorker(start)));
    worker ??= workers.reduce((a, b) => (b.load < a.load ? b : a));
    return worker.validate(path);
  };
}

/** The process's validators: every build in this process shares this pool. */
export const validateInPool = createValidatorPool();
