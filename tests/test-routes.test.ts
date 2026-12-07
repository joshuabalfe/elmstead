/**
 * The two routes that look at the test files (scripts/test-routes.ts): the string-reference index
 * on fixture sources and on this repo, and the import-graph resolver against the pinned vitest, so
 * a vitest upgrade that changes what `related` resolves fails here.
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  buildReferenceIndex,
  resolveRelated,
  scanReferences,
  scanSource,
  stringPaths,
} from "../scripts/test-routes.js";

describe("stringPaths", () => {
  it("finds paths of two or more segments in any quote style", () => {
    const source = `
      const a = "models/examples/example-cottage";
      const b = 'tests/fixtures/two-storey/index.ts';
      const c = \`schema/building.schema.json\`;
    `;
    expect(stringPaths(source).sort()).toEqual([
      "models/examples/example-cottage",
      "schema/building.schema.json",
      "tests/fixtures/two-storey/index.ts",
    ]);
  });

  it("does not count an import or export specifier, or import() or require()", () => {
    const source = `
      import { x } from "../src/shared/schema/schema.js";
      import type { Y } from '../src/backend/cli/load.js';
      export { z } from "./support/viewer-page.js";
      import "./side/effect.js";
      const lazy = await import("../models/elmstead/index.js");
      const old = require("src/legacy/thing");
      import {
        a,
        b,
      } from "../src/shared/multi/line.js";
    `;
    expect(stringPaths(source)).toEqual([]);
  });

  it("ignores comments, single segments, template literals with a variable and non-paths", () => {
    const source = `
      // see "docs/modelling.md" and 'it's'
      /* "tests/commented/out.ts" */
      const one = "models";
      const dynamic = \`models/\${name}/index.ts\`;
      const prose = "a path/with spaces is not one";
      const url = "https://example.com/a";
    `;
    expect(stringPaths(source)).toEqual([]);
  });

  // A scanner that loses a literal selects fewer tests than it should, the unsafe direction.
  it("keeps a path that follows ` // ` inside a string on the same line", () => {
    expect(stringPaths(`const u = "see // models/in/string"; const v = "models/kept/here";`)).toEqual([
      "models/kept/here",
    ]);
  });

  it("keeps a path that follows a regex literal containing quotes, as ifc.test.ts and others have", () => {
    expect(stringPaths(`const r = /["']/; const g = "models/after/regex";`)).toEqual(["models/after/regex"]);
    expect(stringPaths(`if (/Executable doesn't exist/i.test(e)) load("models/after/apostrophe");`)).toEqual([
      "models/after/apostrophe",
    ]);
  });

  it("does not read a division as a regex", () => {
    expect(stringPaths(`const half = (a + b) / 2; const p = "models/after/division"; const q = n / "x";`)).toEqual([
      "models/after/division",
    ]);
  });

  it("reads paths on either side of a multi-line template literal", () => {
    const tick = "`";
    const source = `const a = "models/before/it"; const t = ${tick}\n  models/inside/it\n${tick}; const b = "models/after/it";`;
    expect(stringPaths(source).sort()).toEqual(["models/after/it", "models/before/it"]);
  });

  it("counts a property or variable named from, but not an import", () => {
    expect(
      stringPaths(`const o = { from: "models/a/b" }; const from = "models/c/d"; load("models/e/f");`).sort(),
    ).toEqual(["models/a/b", "models/c/d", "models/e/f"]);
  });

  it("names the directory before the first ${} of a template, when that is a path", () => {
    const tick = "`";
    const source = [
      `const a = ${tick}tests/fixtures/foo/\${name}.ts${tick};`,
      `const b = ${tick}models/\${name}/index.ts${tick};`,
      `const c = ${tick}\${root}/models/elmstead${tick};`,
    ].join("\n");
    expect(stringPaths(source)).toEqual(["tests/fixtures/foo"]);
  });

  it("reads past a nested template inside a ${}", () => {
    const tick = "`";
    const source = `const a = ${tick}x \${f(${tick}y \${z}${tick})} z${tick}; const b = "models/after/nested";`;
    expect(stringPaths(source)).toEqual(["models/after/nested"]);
  });

  it("recovers from an unterminated string at the end of the line", () => {
    expect(stringPaths(`const broken = "models/never/closed;\nconst ok = "models/next/line";`)).toEqual([
      "models/next/line",
    ]);
  });

  it("does not hang or throw on an unterminated template, expression, comment or regex", () => {
    const tick = "`";
    for (const source of [
      `const a = ${tick}open`,
      `const a = ${tick}x \${open`,
      "/* never closed",
      "const r = /open",
      "'",
    ]) {
      expect(() => stringPaths(source), source).not.toThrow();
    }
  });

  it("reads a regex after return, and a division after a closing bracket", () => {
    expect(stringPaths(`function f(a) { return /["']/.test(a) ? "models/after/return" : a[0] / 2; }`)).toEqual([
      "models/after/return",
    ]);
  });

  it("removes a leading ./ and a trailing /", () => {
    expect(stringPaths(`const a = "./models/elmstead/"; const b = "tests/fixtures/revised/";`).sort()).toEqual([
      "models/elmstead",
      "tests/fixtures/revised",
    ]);
  });
});

describe("scanSource", () => {
  it("returns the relative modules a file imports apart from the paths it names", () => {
    const source = `
      import { a } from "./support/viewer-page.js";
      import type { B } from "../src/shared/schema/schema.js";
      import "./side-effect.js";
      export { c } from "./other.js";
      import { d } from "vitest";
      const lazy = await import("./lazy.js");
      const path = "models/elmstead";
    `;
    expect(scanSource(source)).toEqual({
      paths: ["models/elmstead"],
      imports: [
        "./support/viewer-page.js",
        "../src/shared/schema/schema.js",
        "./side-effect.js",
        "./other.js",
        "./lazy.js",
      ],
    });
  });
});

describe("buildReferenceIndex", () => {
  it("maps a path a test names to that test", () => {
    const files = new Map([["tests/a.test.ts", `load("models/elmstead");`]]);
    expect(buildReferenceIndex(files)).toEqual(new Map([["models/elmstead", ["tests/a.test.ts"]]]));
  });

  it("lets a support file stand for every test that imports it, directly or through another", () => {
    const files = new Map([
      ["tests/support/viewer-page.ts", `const config = "src/frontend/vite/vite.config.ts";`],
      ["tests/support/diff-page.ts", `import { open } from "./viewer-page.js";`],
      ["tests/a.test.ts", `import { open } from "./support/viewer-page.js";`],
      ["tests/b.test.ts", `import { page } from "./support/diff-page.js";`],
      ["tests/c.test.ts", `// imports nothing`],
    ]);
    expect(buildReferenceIndex(files).get("src/frontend/vite/vite.config.ts")).toEqual([
      "tests/a.test.ts",
      "tests/b.test.ts",
    ]);
  });

  it("follows imports through a cycle without looping", () => {
    const files = new Map([
      ["tests/support/a.ts", `import "./b.js"; const p = "models/elmstead";`],
      ["tests/support/b.ts", `import "./a.js";`],
      ["tests/x.test.ts", `import "./support/b.js";`],
    ]);
    expect(buildReferenceIndex(files).get("models/elmstead")).toEqual(["tests/x.test.ts"]);
  });

  it("does not index the path an import specifier names", () => {
    const files = new Map([["tests/a.test.ts", `import { s } from "../src/shared/schema/schema.js";`]]);
    expect(buildReferenceIndex(files).size).toBe(0);
  });

  it("ignores a support file no test imports", () => {
    const files = new Map([["tests/support/orphan.ts", `const p = "models/elmstead";`]]);
    expect(buildReferenceIndex(files).size).toBe(0);
  });
});

describe("scanReferences, on this repo", () => {
  const index = scanReferences();

  it("finds that the viewer is named by the browser tests and by tests/snapshot.test.ts", () => {
    const tests = index.get("src/frontend/vite/vite.config.ts") ?? [];
    expect(tests).toContain("tests/snapshot.test.ts");
    expect(tests).toContain("tests/viewer-roof.test.ts");
  });

  it("finds a model named by directory", () => {
    expect(index.get("models/examples/example-cottage")).toContain("tests/plan-vs-3d.test.ts");
  });
});

describe("resolveRelated, against the pinned vitest", () => {
  // One vitest instance for every lookup, as the command uses it: building the module graph is the cost.
  let found: Map<string, string[]>;
  beforeAll(async () => {
    found = await resolveRelated([
      "src/backend/checks/model.ts",
      "tests/support/viewer-page.ts",
      "src/frontend/scene/billboard.ts",
      "docs/modelling.md",
      "no/such/file.ts",
    ]);
  }, 60_000);

  it("selects the tests that import a source file, in every project", () => {
    const tests = found.get("src/backend/checks/model.ts") ?? [];
    expect(tests).toContain("tests/cli.test.ts");
    expect(tests).toContain("tests/checks.test.ts");
  });

  it("selects the tests that import a changed support file", () => {
    expect(found.get("tests/support/viewer-page.ts")).toContain("tests/snapshot.test.ts");
  });

  it("selects nothing for a file only reached through a server or a subprocess, or for a document", () => {
    expect(found.get("src/frontend/scene/billboard.ts")).toEqual([]);
    expect(found.get("docs/modelling.md")).toEqual([]);
  });

  it("gives a path that does not exist no tests", () => {
    expect(found.get("no/such/file.ts")).toEqual([]);
  });
});
