/**
 * The unit project runs every test file no group names, with no browser, uv or CLI subprocess
 * (openspec/specs/test-grouping: "Unit excludes heavy files"). A new file is a unit test until it is
 * given a group, so check that none of the unit files needs what only a group's CI job has: each
 * file, and the support files it imports, is read for the helpers that launch those.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { posix, sep } from "node:path";
import { describe, expect, it } from "vitest";
import { scanSource } from "../scripts/test-routes.js";
import { BROWSER_PREFIX, GROUPS } from "../vitest.config.js";

/** What a test file reaches that the unit job lacks. The ones in `NEEDS_UV` also need uv. */
export type NeedKind =
  "browser-helper" | "playwright" | "cli-subprocess" | "uv-subprocess" | "chromium-src" | "uv-src" | "real-uv";
export interface Need {
  kind: NeedKind;
  text: string;
}
/** The needs a browser-group job, which skips setup-uv, cannot meet. */
export const NEEDS_UV: readonly NeedKind[] = ["cli-subprocess", "uv-subprocess", "uv-src", "real-uv"];

/**
 * Why a test file cannot run in unit: it reaches, itself or through the support files it imports or
 * re-exports from, the viewer page helpers (which launch Chromium), a value import of playwright,
 * the CLI subprocess helper (`run` or `CLI` from tests/support/cli.ts; `runHere` runs in this
 * process), a node:child_process call that runs `uv` or spawns node, tsx or npx on the CLI or
 * scripts/watch.ts (whose builds run the CLI and so uv), the src/ functions that launch Chromium
 * or the real uv themselves (`render3d`, `snapshot3d`, and `runCli` or `verifyIfc` outside
 * tests/support/cli.ts, whose `runHere` passes stubs for both), or validateIfc with no fake `uv`
 * put first on PATH. `read` returns a file's source, or undefined when it is not a file under
 * tests/ (an import of src/ or a package is not followed). It matches patterns rather than
 * parsing, so it catches the usual ways in, not every one: a file that sets `process.env.PATH`
 * anywhere is taken to use a fake uv.
 */
export function heavyNeeds(file: string, read: (path: string) => string | undefined): Need[] {
  const needs: Need[] = [];
  const seen = new Set<string>();
  const visit = (path: string, via: string[]): void => {
    if (seen.has(path)) return;
    seen.add(path);
    const source = read(path);
    if (source === undefined) return;
    const through = via.length > 0 ? ` (through ${via.join(", ")})` : "";
    const need = (kind: NeedKind, text: string): void => {
      needs.push({ kind, text: `${text}${through}` });
    };
    if (BROWSER_HELPERS.includes(path)) need("browser-helper", `imports ${path}`);
    if (PLAYWRIGHT_VALUE.test(source)) need("playwright", `${path} imports playwright`);
    if (SPAWNS_CLI.test(source)) need("cli-subprocess", `${path} spawns the CLI or scripts/watch.ts`);
    if (SPAWNS_UV.test(source)) need("uv-subprocess", `${path} runs uv in a subprocess`);
    let importsValidateIfc = false;
    for (const specifier of scanSource(source).imports) {
      const target = posix.join(posix.dirname(path), specifier).replace(/\.[cm]?js$/, ".ts");
      if (target === CLI_HELPER && importsValue(source, specifier, ["run", "CLI"])) {
        need("cli-subprocess", `${path} imports the CLI subprocess helper from ${CLI_HELPER}`);
      }
      const heavy = path === CLI_HELPER ? undefined : HEAVY_SRC[target];
      if (heavy !== undefined && importsValue(source, specifier, heavy.names)) {
        need(heavy.kind, `${path} imports ${heavy.names.join(" or ")} from ${target}, which launch Chromium or uv`);
      }
      if (target === VALIDATE && importsValue(source, specifier, ["validateIfc"])) importsValidateIfc = true;
      if (target.startsWith("tests/")) visit(target, path === file ? via : [...via, path]);
    }
    if ((importsValidateIfc || /\bvalidateIfc\s*\(/.test(source)) && !/process\.env\.PATH\s*=/.test(source)) {
      need("real-uv", `${path} calls validateIfc against the real uv`);
    }
  };
  visit(file, []);
  return needs;
}

/** The support files that launch headless Chromium. */
const BROWSER_HELPERS = ["tests/support/viewer-page.ts", "tests/support/diff-mode-page.ts"];
const CLI_HELPER = "tests/support/cli.ts";
const VALIDATE = "src/backend/ifc/validate.ts";
/** The src/ modules whose named exports launch Chromium or the real uv when called. */
const HEAVY_SRC: Record<string, { names: string[]; kind: NeedKind }> = {
  "src/backend/render/index.ts": { names: ["render3d"], kind: "chromium-src" },
  "src/backend/render/snapshot3d.ts": { names: ["snapshot3d"], kind: "chromium-src" },
  "src/backend/cli/run.ts": { names: ["runCli", "verifyIfc"], kind: "uv-src" },
};

/** A node:child_process call, up to its first argument. */
const CHILD = String.raw`\b(?:spawn|spawnSync|exec|execSync|execFile|execFileSync)\s*\(\s*`;
/** A child_process call whose command is uv, as a program or the first word of a shell line. */
const SPAWNS_UV = new RegExp(String.raw`${CHILD}["'\`]uv(?:["'\`]|\s)`);
/**
 * A child_process call that starts node, tsx or npx with the CLI entry or scripts/watch.ts in the
 * same statement.
 */
const SPAWNS_CLI = new RegExp(
  String.raw`${CHILD}(?:process\.execPath|["'\`](?:node|tsx|npx)["'\`])[^;]*?(?:src/backend/cli/|scripts/watch\.ts)`,
);

/** playwright, playwright-core or @playwright/test, or a subpath of one. */
const PLAYWRIGHT = `["'](?:@playwright/test|playwright(?:-core)?)(?:/[^"']*)?["']`;
/** A value import or re-export of playwright: not `import type` or `export type`. */
const PLAYWRIGHT_VALUE = new RegExp(
  `^\\s*(?:import|export)\\s+(?!type\\b)[^;=()]*?from\\s*${PLAYWRIGHT}|^\\s*import\\s*${PLAYWRIGHT}|import\\(\\s*${PLAYWRIGHT}\\s*\\)`,
  "m",
);

/**
 * Whether an import or re-export of `specifier` takes one of `heavy` as a value (or the whole
 * module, with `* as` or `export *`).
 */
function importsValue(source: string, specifier: string, heavy: readonly string[]): boolean {
  const quoted = specifier.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const clauses = [
    ...source.matchAll(new RegExp(`(?:import|export)\\s+(type\\s+)?([^;=()]*?)\\s+from\\s*["']${quoted}["']`, "g")),
  ];
  return clauses.some(([, typeOnly, clause]) => {
    if (typeOnly || clause === undefined) return false;
    if (/^\*/.test(clause.trim())) return true;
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
// Every test file under tests/, at any depth, as the unit project's `tests/**/*.test.ts` takes them.
const unitFiles = readdirSync("tests", { recursive: true, encoding: "utf8" })
  .filter((f) => f.endsWith(".test.ts"))
  .map((f) => `tests/${f.split(sep).join("/")}`)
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
        ({ text }) => `${file}: ${text}; add it to a group in vitest.config.ts (GROUPS) and the CI matrix`,
      ),
    );
    expect(heavy).toEqual([]);
  });
});

describe("the non-browser heavy groups", () => {
  // Their files are heavy by definition, so each must be one the check would keep out of unit:
  // this runs the check against the real heavy files, not only the fixtures below.
  it("have no file the check would let into unit", () => {
    const files = Object.entries(GROUPS)
      .filter(([name]) => !name.startsWith(BROWSER_PREFIX))
      .flatMap(([, files]) => [...files]);
    expect(files.length).toBeGreaterThan(0);
    expect(files.filter((file) => heavyNeeds(file, fromDisk).length === 0)).toEqual([]);
  });
});

describe("the browser groups", () => {
  // Their CI jobs skip setup-uv (.github/workflows/ci.yml), so none of their files may need it.
  it("run no file that needs uv: the CLI subprocess, runCli or verifyIfc, or validateIfc", () => {
    const browserFiles = Object.entries(GROUPS)
      .filter(([name]) => name.startsWith(BROWSER_PREFIX))
      .flatMap(([, files]) => [...files]);
    expect(browserFiles.length).toBeGreaterThan(0);
    const needUv = browserFiles.flatMap((file) =>
      heavyNeeds(file, fromDisk)
        .filter(({ kind }) => NEEDS_UV.includes(kind))
        .map(({ text }) => `${file}: ${text}; move it out of its browser group, or install uv for that job`),
    );
    expect(needUv).toEqual([]);
  });
});

describe("heavyNeeds", () => {
  const files = (sources: Record<string, string>) => (path: string) => sources[path];
  const texts = (file: string, read: (path: string) => string | undefined) => heavyNeeds(file, read).map((n) => n.text);

  it("finds a viewer page helper imported directly or through another support file", () => {
    const read = files({
      "tests/a.test.ts": `import { page } from "./support/viewer-page.js";`,
      "tests/b.test.ts": `import { compare } from "./support/plan-compare.js";`,
      "tests/c.test.ts": `import { open } from "./support/diff-mode-page.js";`,
      "tests/support/plan-compare.ts": `import { publish } from "./viewer-page.js";`,
      "tests/support/viewer-page.ts": `import { chromium } from "playwright";`,
      "tests/support/diff-mode-page.ts": `export const open = 1;`,
    });
    expect(texts("tests/a.test.ts", read)[0]).toBe("imports tests/support/viewer-page.ts");
    expect(texts("tests/b.test.ts", read)[0]).toBe(
      "imports tests/support/viewer-page.ts (through tests/support/plan-compare.ts)",
    );
    expect(texts("tests/c.test.ts", read)).toEqual(["imports tests/support/diff-mode-page.ts"]);
  });

  it("finds a value import of playwright, but not a type-only one", () => {
    const read = files({
      "tests/a.test.ts": `import { chromium } from "playwright";`,
      "tests/b.test.ts": `import { VIEWPORT } from "./support/cheap.js";`,
      "tests/support/cheap.ts": `import type { Page } from "playwright";`,
      "tests/c.test.ts": `const { chromium } = await import("playwright");`,
    });
    expect(texts("tests/a.test.ts", read)).toEqual(["tests/a.test.ts imports playwright"]);
    expect(texts("tests/b.test.ts", read)).toEqual([]);
    expect(texts("tests/c.test.ts", read)).toEqual(["tests/c.test.ts imports playwright"]);
  });

  it("finds the CLI subprocess helper, but not the in-process runner beside it", () => {
    const read = files({
      "tests/a.test.ts": `import { run, dirs } from "./support/cli.js";`,
      "tests/b.test.ts": `import { output, runHere, type Result } from "./support/cli.js";`,
      "tests/c.test.ts": `import { CLI as entry } from "./support/cli.js";`,
      "tests/support/cli.ts": `import { spawnSync } from "node:child_process";`,
    });
    expect(texts("tests/a.test.ts", read)).toEqual([
      "tests/a.test.ts imports the CLI subprocess helper from tests/support/cli.ts",
    ]);
    expect(texts("tests/b.test.ts", read)).toEqual([]);
    expect(texts("tests/c.test.ts", read)).toHaveLength(1);
  });

  it("finds the src functions that launch Chromium or uv, except the CLI helper's stubbed runCli", () => {
    const read = files({
      "tests/a.test.ts": `import { render3d, renderAll } from "../src/backend/render/index.js";`,
      "tests/b.test.ts": `import { runCli } from "../src/backend/cli/run.js";`,
      "tests/c.test.ts": `import { renderAll } from "../src/backend/render/index.js";\nimport type { CliDeps } from "../src/backend/cli/run.js";`,
      "tests/d.test.ts": `import { runHere } from "./support/cli.js";`,
      "tests/support/cli.ts": `import { runCli, type CliDeps } from "../../src/backend/cli/run.js";`,
    });
    expect(texts("tests/a.test.ts", read)).toEqual([
      "tests/a.test.ts imports render3d from src/backend/render/index.ts, which launch Chromium or uv",
    ]);
    expect(texts("tests/b.test.ts", read)).toEqual([
      "tests/b.test.ts imports runCli or verifyIfc from src/backend/cli/run.ts, which launch Chromium or uv",
    ]);
    expect(texts("tests/c.test.ts", read)).toEqual([]);
    expect(texts("tests/d.test.ts", read)).toEqual([]);
  });

  it("finds validateIfc against the real uv, but not with a fake uv first on PATH", () => {
    const read = files({
      "tests/a.test.ts": `import { validateIfc } from "../src/backend/ifc/validate.js";\nawait validateIfc(path);`,
      "tests/b.test.ts": `process.env.PATH = \`\${dir}:\${old}\`;\nawait validateIfc("t.ifc");`,
    });
    expect(texts("tests/a.test.ts", read)).toEqual(["tests/a.test.ts calls validateIfc against the real uv"]);
    expect(texts("tests/b.test.ts", read)).toEqual([]);
  });

  it("finds the other playwright packages, subpaths and re-exports", () => {
    const read = files({
      "tests/a.test.ts": `import { chromium } from "playwright-core";`,
      "tests/b.test.ts": `import { test } from "@playwright/test";`,
      "tests/c.test.ts": `import { devices } from "playwright/lib/server";`,
      "tests/d.test.ts": `import { browser } from "./support/re.js";`,
      "tests/support/re.ts": `export { chromium as browser } from "playwright";`,
      "tests/e.test.ts": `export * from "playwright";`,
      "tests/f.test.ts": `export type { Page } from "playwright-core";`,
    });
    expect(texts("tests/a.test.ts", read)).toEqual(["tests/a.test.ts imports playwright"]);
    expect(texts("tests/b.test.ts", read)).toEqual(["tests/b.test.ts imports playwright"]);
    expect(texts("tests/c.test.ts", read)).toEqual(["tests/c.test.ts imports playwright"]);
    expect(texts("tests/d.test.ts", read)).toEqual(["tests/support/re.ts imports playwright"]);
    expect(texts("tests/e.test.ts", read)).toEqual(["tests/e.test.ts imports playwright"]);
    expect(texts("tests/f.test.ts", read)).toEqual([]);
  });

  it("finds a support file that re-exports a src function that launches Chromium or uv", () => {
    const read = files({
      "tests/a.test.ts": `import { render3d } from "./support/re.js";`,
      "tests/support/re.ts": `export { render3d } from "../../src/backend/render/index.js";`,
      "tests/b.test.ts": `export * from "../src/backend/cli/run.js";`,
    });
    expect(texts("tests/a.test.ts", read)).toEqual([
      "tests/support/re.ts imports render3d from src/backend/render/index.ts, which launch Chromium or uv",
    ]);
    expect(texts("tests/b.test.ts", read)).toHaveLength(1);
  });

  it("finds validateIfc imported under another name or passed as a callback", () => {
    const read = files({
      "tests/a.test.ts": `import { validateIfc as v } from "../src/backend/ifc/validate.js";\nawait v(path);`,
      "tests/b.test.ts": `import { validateIfc } from "../src/backend/ifc/validate.js";\nawait Promise.all(paths.map(validateIfc));`,
      "tests/c.test.ts": `import type { IfcValidation } from "../src/backend/ifc/validate.js";`,
    });
    expect(texts("tests/a.test.ts", read)).toEqual(["tests/a.test.ts calls validateIfc against the real uv"]);
    expect(texts("tests/b.test.ts", read)).toEqual(["tests/b.test.ts calls validateIfc against the real uv"]);
    expect(texts("tests/c.test.ts", read)).toEqual([]);
  });

  it("says which needs also need uv, as the browser groups' check reads them", () => {
    const read = files({
      "tests/a.test.ts": `import { run } from "./support/cli.js";`,
      "tests/b.test.ts": `import { runCli } from "../src/backend/cli/run.js";`,
      "tests/c.test.ts": `import { validateIfc } from "../src/backend/ifc/validate.js";`,
      "tests/d.test.ts": `import { render3d } from "../src/backend/render/index.js";\nimport { page } from "./support/viewer-page.js";`,
      "tests/support/cli.ts": `export const run = 1;`,
      "tests/support/viewer-page.ts": `import { chromium } from "playwright";`,
    });
    const uv = (file: string) => heavyNeeds(file, read).filter(({ kind }) => NEEDS_UV.includes(kind));
    expect(uv("tests/a.test.ts").map((n) => n.kind)).toEqual(["cli-subprocess"]);
    expect(uv("tests/b.test.ts").map((n) => n.kind)).toEqual(["uv-src"]);
    expect(uv("tests/c.test.ts").map((n) => n.kind)).toEqual(["real-uv"]);
    expect(heavyNeeds("tests/d.test.ts", read).map((n) => n.kind)).toEqual([
      "chromium-src",
      "browser-helper",
      "playwright",
    ]);
    expect(uv("tests/d.test.ts")).toEqual([]);
  });

  it("finds uv run directly through node:child_process, but not another command", () => {
    const read = files({
      "tests/a.test.ts": `const r = spawnSync("uv", ["run", "validator/validate.py", f]);`,
      "tests/b.test.ts": `execFileSync( 'uv' , ["--version"]);`,
      "tests/c.test.ts": `execSync("uv run --quiet validator/validate.py");`,
      "tests/d.test.ts": `execFileSync("git", ["ls-files"]);\nconst uv = "uv";`,
      "tests/e.test.ts": `spawn("uvicorn", []);`,
    });
    expect(texts("tests/a.test.ts", read)).toEqual(["tests/a.test.ts runs uv in a subprocess"]);
    expect(texts("tests/b.test.ts", read)).toEqual(["tests/b.test.ts runs uv in a subprocess"]);
    expect(texts("tests/c.test.ts", read)).toEqual(["tests/c.test.ts runs uv in a subprocess"]);
    expect(texts("tests/d.test.ts", read)).toEqual([]);
    expect(texts("tests/e.test.ts", read)).toEqual([]);
    expect(heavyNeeds("tests/a.test.ts", read).map((n) => n.kind)).toEqual(["uv-subprocess"]);
    expect(NEEDS_UV).toContain("uv-subprocess");
  });

  it("finds the CLI or the watch script spawned directly, but not another script", () => {
    const read = files({
      "tests/a.test.ts": `spawn(process.execPath, ["--import", "tsx", join(ROOT, "scripts/watch.ts"), ...args], {});`,
      "tests/b.test.ts": `spawnSync("tsx", ["src/backend/cli/index.ts", "build", m]);`,
      "tests/c.test.ts": `execFileSync("npx", ["tsx", "src/backend/cli/index.ts"]);`,
      "tests/d.test.ts": `spawnSync(process.execPath, ["--import", "tsx", "scripts/test-changed.ts"]);\nconst s = "scripts/watch.ts";`,
    });
    expect(texts("tests/a.test.ts", read)).toEqual(["tests/a.test.ts spawns the CLI or scripts/watch.ts"]);
    expect(texts("tests/b.test.ts", read)).toEqual(["tests/b.test.ts spawns the CLI or scripts/watch.ts"]);
    expect(texts("tests/c.test.ts", read)).toEqual(["tests/c.test.ts spawns the CLI or scripts/watch.ts"]);
    expect(texts("tests/d.test.ts", read)).toEqual([]);
    expect(heavyNeeds("tests/a.test.ts", read).map((n) => n.kind)).toEqual(["cli-subprocess"]);
  });

  it("follows an import cycle without looping", () => {
    const read = files({
      "tests/a.test.ts": `import "./support/x.js";`,
      "tests/support/x.ts": `import "./y.js";`,
      "tests/support/y.ts": `import "./x.js";`,
    });
    expect(texts("tests/a.test.ts", read)).toEqual([]);
  });
});
