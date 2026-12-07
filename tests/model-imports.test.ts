/**
 * Models are written against the authoring API only: a file under models/ may import, from src/,
 * the model API (src/backend/model/index.ts), a constraints file (constraints.ts or
 * <name>.constraints.ts) also the constraints API (src/backend/constraints/index.ts), and nothing
 * else. So src/ can change behind those two without touching a model, and a model always sees one
 * API.
 */
import { readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = resolve(import.meta.dirname, "..");
const SRC = join(ROOT, "src");
const MODEL_API = "src/backend/model/index";
const CONSTRAINTS_API = "src/backend/constraints/index";
const isConstraintsFile = (file: string): boolean => /(^|[./])constraints\.[cm]?ts$/.test(basename(file));

const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });

/** Every module specifier a file imports or re-exports, statically or dynamically. */
const specifiers = (code: string): string[] =>
  [/\bfrom\s+["']([^"']+)["']/g, /\bimport\(\s*["']([^"']+)["']\s*\)/g, /^\s*import\s+["']([^"']+)["']/gm].flatMap(
    (pattern) => [...code.matchAll(pattern)].map((m) => m[1]!),
  );

/** The imports in `code`, a file at `file`, that reach into src/ past the APIs it may use, as `file: specifier`. */
function apiViolations(file: string, code: string): string[] {
  return specifiers(code)
    .filter((spec) => spec.startsWith("."))
    .filter((spec) => {
      const rel = relative(SRC, resolve(dirname(file), spec));
      if (rel.startsWith("..") || rel.startsWith(sep)) return false;
      const target = `src/${rel.split(sep).join("/")}`.replace(/\.[cm]?[jt]s$/, "");
      return !(target === MODEL_API || (target === CONSTRAINTS_API && isConstraintsFile(file)));
    })
    .map((spec) => `${relative(ROOT, file)}: ${spec}`);
}

describe("models import the authoring API only", () => {
  it("finds an import past the API, and allows the model API", () => {
    const file = join(ROOT, "models/example/first/openings.ts");
    expect(apiViolations(file, 'import { wallLength } from "../../../src/shared/geometry/wall.js";')).toEqual([
      "models/example/first/openings.ts: ../../../src/shared/geometry/wall.js",
    ]);
    expect(apiViolations(file, 'import type { Storey } from "../../../src/shared/schema/schema.js";')).toHaveLength(1);
    expect(apiViolations(file, 'const m = await import("../../../src/backend/cli/load.js");')).toHaveLength(1);
    expect(
      apiViolations(
        file,
        [
          'import { door } from "../../../src/backend/model/index.js";',
          'import { front } from "../walls.js";',
          'import { describe } from "vitest";',
        ].join("\n"),
      ),
    ).toEqual([]);
  });

  it("allows the constraints API from a constraints file only", () => {
    const code = 'import { inRoom } from "../../src/backend/constraints/index.js";';
    expect(apiViolations(join(ROOT, "models/example/index.ts"), code)).toEqual([
      "models/example/index.ts: ../../src/backend/constraints/index.js",
    ]);
    expect(apiViolations(join(ROOT, "models/example/constraints.ts"), code)).toEqual([]);
    expect(
      apiViolations(
        join(ROOT, "models/example/revisions/x.constraints.ts"),
        'import { inRoom } from "../../../src/backend/constraints/index.js";',
      ),
    ).toEqual([]);
  });

  it("holds for every file under models/", () => {
    const files = walk(join(ROOT, "models")).filter((f) => /\.[cm]?ts$/.test(f));
    expect(files.length).toBeGreaterThan(0);
    expect(files.flatMap((f) => apiViolations(f, readFileSync(f, "utf8")))).toEqual([]);
  });
});
