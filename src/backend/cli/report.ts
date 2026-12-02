/**
 * The machine-readable report `--report=<file>` writes: one JSON file per run, whatever the outcome,
 * for a program (such as the hosted chat) to read instead of parsing printed lines.
 */
import { dirname } from "node:path";
import { mkdirSync } from "node:fs";
import type { Issue } from "../checks/issue.js";
import type { ConstraintsReport } from "../constraints/check.js";
import type { LoadedConstraints } from "../constraints/load.js";
import { writeFileAtomic } from "../io.js";

export interface ReportConstraints {
  /** The constraints file checked, or null when the model has none. */
  file: string | null;
  met: number;
  total: number;
  /** Each constraint checked: its id, its definition as written and whether it was met. */
  constraints: ConstraintsReport["results"];
  /** For a revision: where its own constraints file is, and the base ids it removed and replaced. */
  revision?: { ownFile: string; removed: string[]; replaced: string[]; added: number };
}

export interface Report {
  command: string | null;
  /** The model path as given. */
  model: string | null;
  /** The output name, once the model has loaded. */
  name: string | null;
  passed: boolean;
  issues: Issue[];
  constraints: ReportConstraints;
}

export const NO_CONSTRAINTS: ReportConstraints = { file: null, met: 0, total: 0, constraints: [] };

export function reportConstraints(loaded: LoadedConstraints, checked: ConstraintsReport): ReportConstraints {
  const rev = loaded.revision;
  const edits = rev?.edits;
  return {
    file: loaded.path,
    met: checked.met,
    total: checked.total,
    constraints: checked.results,
    ...(rev
      ? {
          revision: {
            ownFile: rev.ownPath,
            removed: edits?.removedIds ?? [],
            replaced: edits?.replacedIds ?? [],
            added: edits?.added ?? 0,
          },
        }
      : {}),
  };
}

/** The value of `--report=<file>`: undefined without the flag, "" when it names no file. */
export function reportPath(argv: readonly string[]): string | undefined {
  const flag = argv.findLast((a) => a.startsWith("--report="));
  return flag?.slice("--report=".length);
}

export function writeReport(path: string, report: Report): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileAtomic(path, `${JSON.stringify(report, null, 2)}\n`);
}
