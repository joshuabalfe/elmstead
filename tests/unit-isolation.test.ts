/**
 * The unit project runs every test file no group names, with no browser, uv or CLI subprocess
 * (openspec/specs/test-grouping: "Unit excludes heavy files"). A new file is a unit test until it is
 * given a group, so check that none of the unit files needs what only a group's CI job has: each
 * file, and the support files it imports, is read for the helpers that launch those.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { posix } from "node:path";
import { describe, expect, it } from "vitest";
import { scanSource } from "../scripts/test-routes.js";
import { BROWSER_PREFIX, GROUPS } from "../vitest.config.js";

/**
 * Why a test file cannot run in unit: it reaches, itself or through the support files it imports,
 * the viewer page helpers (which launch Chromium), a value import of playwright, the CLI subprocess
 * helper (`run` or `CLI` from tests/support/cli.ts; `runHere` runs in this process), the src/
 * functions that launch Chromium or the real uv themselves (`render3d`, `snapshot3d`, and `runCli`
 * or `verifyIfc` outside tests/support/cli.ts, whose `runHere` passes stubs for both), or
 * validateIfc with no fake `uv` put first on PATH. `read` returns a file's source, or undefined when
 * it is not a file under tests/ (an import of src/ or a package is not followed).
 */
export function heavyNeeds(file: string, read: (path: string) => string | undefined): string[] {
  const reasons: string[] = [];
  const seen = new Set<string>();
  const visit = (path: string, via: string[]): void => {
    if (seen.has(path)) return;
    seen.add(path);
    const source = read(path);
    if (source === undefined) return;
    const through = via.length > 0 ? ` (through ${via.join(", ")})` : "";
    if (BROWSER_HELPERS.includes(path)) reasons.push(`imports ${path}${through}`);
    if (/^\s*import\s+(?!type\b)[^;]*?from\s*["']playwright["']|import\(\s*["']playwright["']\s*\)/m.test(source)) {
      reasons.push(`${path} imports playwright${through}`);
    }
    for (const specifier of scanSource(source).imports) {
      const target = posix.join(posix.dirname(path), specifier).replace(/\.[cm]?js$/, ".ts");
      if (target === CLI_HELPER && importsValue(source, specifier, ["run", "CLI"])) {
        reasons.push(`${path} imports the CLI subprocess helper from ${CLI_HELPER}${through}`);
      }
      const heavy = path === CLI_HELPER ? undefined : HEAVY_SRC[target];
      if (heavy !== undefined && importsValue(source, specifier, heavy)) {
        reasons.push(`${path} imports ${heavy.join(" or ")} from ${target}, which launch Chromium or uv${through}`);
      }
      if (target.startsWith("tests/")) visit(target, path === file ? via : [...via, path]);
    }
    if (/\bvalidateIfc\s*\(/.test(source) && !/process\.env\.PATH\s*=/.test(source)) {
      reasons.push(`${path} calls validateIfc against the real uv${through}`);
    }
  };
  visit(file, []);
  return reasons;
}

/** The support files that launch headless Chromium. */
const BROWSER_HELPERS = ["tests/support/viewer-page.ts", "tests/support/diff-mode-page.ts"];
const CLI_HELPER = "tests/support/cli.ts";
/** The src/ modules whose named exports launch Chromium or the real uv when called. */
const HEAVY_SRC: Record<string, string[]> = {
  "src/backend/render/index.ts": ["render3d"],
  "src/backend/render/snapshot3d.ts": ["snapshot3d"],
  "src/backend/cli/run.ts": ["runCli", "verifyIfc"],
};

/** Whether an import of `specifier` takes one of `heavy` as a value (or the whole module with `* as`). */
function importsValue(source: string, specifier: string, heavy: readonly string[]): boolean {
  const quoted = specifier.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const clauses = [...source.matchAll(new RegExp(`import\\s+(type\\s+)?([^;]*?)\\s+from\\s*["']${quoted}["']`, "g"))];
  return clauses.some(([, typeOnly, clause]) => {
    if (typeOnly || clause === undefined) return false;
    if (/\*\s+as\s+/.test(clause)) return true;
    const names = /\{([^}]*)\}/.exec(clause)?.[1] ?? "";
    return names
      .split(",")
      .map((n) => n.trim())
      .filter((n) => !n.startsWith("type "))
      .map((n) => n.split(/\s+as\s+/)[0]!.trim())
      .some((n) => heavy.includes(n));
  });
}

const fromDisk = (path: string): string | undefined =>
  path.startsWith("tests/") && existsSync(path) ? readFileSync(path, "utf8") : undefined;

const named: string[] = Object.values(GROUPS).flat();
// This file is left out: its fixtures below are the very imports and calls the check looks for.
const SELF = "tests/unit-isolation.test.ts";
const unitFiles = readdirSync("tests")
  .filter((f) => f.endsWith(".test.ts"))
  .map((f) => `tests/${f}`)
  .filter((f) => !named.includes(f) && f !== SELF)
  .sort();

describe("the unit project", () => {
  it("is read from disk, and this file is one of the unit files", () => {
    expect(unitFiles.length).toBeGreaterThan(20);
    expect(named).not.toContain(SELF);
  });

  it("runs no file that needs a browser, uv or the CLI in a subprocess", () => {
    const heavy = unitFiles.flatMap((file) =>
      heavyNeeds(file, fromDisk).map(
        (reason) => `${file}: ${reason}; add it to a group in vitest.config.ts (GROUPS) and the CI matrix`,
      ),
    );
    expect(heavy).toEqual([]);
  });
});

describe("the browser groups", () => {
  // Their CI jobs skip setup-uv (.github/workflows/ci.yml), so none of their files may need it.
  it("run no file that calls validateIfc against the real uv", () => {
    const browserFiles = Object.entries(GROUPS)
      .filter(([name]) => name.startsWith(BROWSER_PREFIX))
      .flatMap(([, files]) => [...files]);
    expect(browserFiles.length).toBeGreaterThan(0);
    const needUv = browserFiles.flatMap((file) =>
      heavyNeeds(file, fromDisk)
        .filter((reason) => reason.includes("validateIfc"))
        .map((reason) => `${file}: ${reason}; move it out of its browser group, or install uv for that job`),
    );
    expect(needUv).toEqual([]);
  });
});

describe("heavyNeeds", () => {
  const files = (sources: Record<string, string>) => (path: string) => sources[path];

  it("finds a viewer page helper imported directly or through another support file", () => {
    const read = files({
      "tests/a.test.ts": `import { page } from "./support/viewer-page.js";`,
      "tests/b.test.ts": `import { compare } from "./support/plan-compare.js";`,
      "tests/c.test.ts": `import { open } from "./support/diff-mode-page.js";`,
      "tests/support/plan-compare.ts": `import { publish } from "./viewer-page.js";`,
      "tests/support/viewer-page.ts": `import { chromium } from "playwright";`,
      "tests/support/diff-mode-page.ts": `export const open = 1;`,
    });
    expect(heavyNeeds("tests/a.test.ts", read)[0]).toBe("imports tests/support/viewer-page.ts");
    expect(heavyNeeds("tests/b.test.ts", read)[0]).toBe(
      "imports tests/support/viewer-page.ts (through tests/support/plan-compare.ts)",
    );
    expect(heavyNeeds("tests/c.test.ts", read)).toEqual(["imports tests/support/diff-mode-page.ts"]);
  });

  it("finds a value import of playwright, but not a type-only one", () => {
    const read = files({
      "tests/a.test.ts": `import { chromium } from "playwright";`,
      "tests/b.test.ts": `import { VIEWPORT } from "./support/cheap.js";`,
      "tests/support/cheap.ts": `import type { Page } from "playwright";`,
      "tests/c.test.ts": `const { chromium } = await import("playwright");`,
    });
    expect(heavyNeeds("tests/a.test.ts", read)).toEqual(["tests/a.test.ts imports playwright"]);
    expect(heavyNeeds("tests/b.test.ts", read)).toEqual([]);
    expect(heavyNeeds("tests/c.test.ts", read)).toEqual(["tests/c.test.ts imports playwright"]);
  });

  it("finds the CLI subprocess helper, but not the in-process runner beside it", () => {
    const read = files({
      "tests/a.test.ts": `import { run, dirs } from "./support/cli.js";`,
      "tests/b.test.ts": `import { output, runHere, type Result } from "./support/cli.js";`,
      "tests/c.test.ts": `import { CLI as entry } from "./support/cli.js";`,
      "tests/support/cli.ts": `import { spawnSync } from "node:child_process";`,
    });
    expect(heavyNeeds("tests/a.test.ts", read)).toEqual([
      "tests/a.test.ts imports the CLI subprocess helper from tests/support/cli.ts",
    ]);
    expect(heavyNeeds("tests/b.test.ts", read)).toEqual([]);
    expect(heavyNeeds("tests/c.test.ts", read)).toHaveLength(1);
  });

  it("finds the src functions that launch Chromium or uv, except the CLI helper's stubbed runCli", () => {
    const read = files({
      "tests/a.test.ts": `import { render3d, renderAll } from "../src/backend/render/index.js";`,
      "tests/b.test.ts": `import { runCli } from "../src/backend/cli/run.js";`,
      "tests/c.test.ts": `import { renderAll } from "../src/backend/render/index.js";\nimport type { CliDeps } from "../src/backend/cli/run.js";`,
      "tests/d.test.ts": `import { runHere } from "./support/cli.js";`,
      "tests/support/cli.ts": `import { runCli, type CliDeps } from "../../src/backend/cli/run.js";`,
    });
    expect(heavyNeeds("tests/a.test.ts", read)).toEqual([
      "tests/a.test.ts imports render3d from src/backend/render/index.ts, which launch Chromium or uv",
    ]);
    expect(heavyNeeds("tests/b.test.ts", read)).toEqual([
      "tests/b.test.ts imports runCli or verifyIfc from src/backend/cli/run.ts, which launch Chromium or uv",
    ]);
    expect(heavyNeeds("tests/c.test.ts", read)).toEqual([]);
    expect(heavyNeeds("tests/d.test.ts", read)).toEqual([]);
  });

  it("finds validateIfc against the real uv, but not with a fake uv first on PATH", () => {
    const read = files({
      "tests/a.test.ts": `import { validateIfc } from "../src/backend/ifc/validate.js";\nawait validateIfc(path);`,
      "tests/b.test.ts": `process.env.PATH = \`\${dir}:\${old}\`;\nawait validateIfc("t.ifc");`,
    });
    expect(heavyNeeds("tests/a.test.ts", read)).toEqual(["tests/a.test.ts calls validateIfc against the real uv"]);
    expect(heavyNeeds("tests/b.test.ts", read)).toEqual([]);
  });

  it("follows an import cycle without looping", () => {
    const read = files({
      "tests/a.test.ts": `import "./support/x.js";`,
      "tests/support/x.ts": `import "./y.js";`,
      "tests/support/y.ts": `import "./x.js";`,
    });
    expect(heavyNeeds("tests/a.test.ts", read)).toEqual([]);
  });
});
