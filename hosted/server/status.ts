/** The status line: after a turn, check each model or revision it touched and say how it stands. */
import { execFile } from "node:child_process";
import { existsSync, readFileSync, rmSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { promisify } from "node:util";

const exec = promisify(execFile);

/** The model or revision a changed file belongs to, as the path the CLI takes; undefined outside a model. */
export function modelOf(file: string, exists: (p: string) => boolean): string | undefined {
  if (!file.startsWith("models/") || !file.endsWith(".ts")) return undefined;
  const parent = basename(dirname(file));
  const name = basename(file);
  if (parent === "revisions" && name !== "index.ts") return file.replace(/\.constraints\.ts$/, ".ts");
  for (let dir = dirname(file); dir.startsWith("models/") && dir !== "models"; dir = dirname(dir))
    if (exists(join(dir, "index.ts"))) return dir;
  return undefined;
}

export function modelsTouched(clone: string, files: readonly string[]): string[] {
  const exists = (p: string) => existsSync(join(clone, p));
  return [...new Set(files.map((f) => modelOf(f, exists)).filter((m): m is string => m !== undefined && exists(m)))];
}

interface Report {
  name: string | null;
  passed: boolean;
  issues: { level: string; message: string }[];
  constraints: { file: string | null; met: number; total: number };
}

export interface Status {
  model: string;
  /** The viewer's name for it: `house` or `house@idea`. */
  name: string;
  passed: boolean;
  line: string;
}

/** How the homeowner knows a model: their home, or one of their ideas. */
export function label(name: string): string {
  const at = name.indexOf("@");
  if (at < 0) return "Your home as it is";
  return `Your idea (${name
    .slice(at + 1)
    .replaceAll("@", ", ")
    .replaceAll("-", " ")})`;
}

export function statusLine(r: Report): string {
  const errors = r.issues.filter((i) => i.level === "ERROR").length;
  const c = r.constraints;
  const measured = c.file ? `, ${c.met} of ${c.total} measurements met` : "";
  const who = label(r.name ?? "model");
  if (r.passed) return `${who}: checks pass${measured}`;
  return `${who}: ${errors} ${errors === 1 ? "problem" : "problems"} to fix${measured}`;
}

/** Runs `check --report` on one model in the clone. */
export async function checkModel(clone: string, model: string, scratch: string): Promise<Status> {
  const file = join(scratch, `report-${Date.now()}-${Math.random().toString(16).slice(2)}.json`);
  try {
    await exec(
      join(clone, "node_modules", ".bin", "tsx"),
      ["src/backend/cli/index.ts", "check", model, `--report=${file}`],
      {
        cwd: clone,
        timeout: 120_000,
      },
    ).catch(() => undefined); // a failing check exits 1; the report says why
    if (!existsSync(file) || statSync(file).size === 0)
      return { model, name: model, passed: false, line: `${model}: could not be checked` };
    const r = JSON.parse(readFileSync(file, "utf8")) as Report;
    return { model, name: r.name ?? model, passed: r.passed, line: statusLine(r) };
  } finally {
    rmSync(file, { force: true });
  }
}
