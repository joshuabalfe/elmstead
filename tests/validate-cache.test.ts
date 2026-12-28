/**
 * The IfcOpenShell validation cache (elm-99): its key follows the IFC's bytes and the validator's
 * files, a result with an ERROR is never recorded, a hit skips the validator, and the flag and the
 * environment variable bypass it.
 */
import { cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { validateCached } from "../src/backend/cli/run.js";
import type { IfcValidation } from "../src/backend/ifc/validate.js";
import {
  CACHE_DIR,
  VALIDATOR_FILES,
  cacheDisabled,
  cacheKey,
  prune,
  readCached,
  validatorHash,
  writeCached,
} from "../src/backend/ifc/validate-cache.js";
import { PROJECT_ROOT } from "../src/backend/root.js";

const dirs: string[] = [];
const temp = (): string => {
  const d = mkdtempSync(join(tmpdir(), "elmstead-vcache-"));
  dirs.push(d);
  return d;
};
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const bytes = (s: string): Uint8Array => new TextEncoder().encode(s);
const PASS: IfcValidation = { issues: [], errors: 0, warnings: 0 };
const WARNED: IfcValidation = {
  issues: [{ level: "WARNING", id: "wall-south", message: "ifc: something odd" }],
  errors: 0,
  warnings: 1,
};
const FAILED: IfcValidation = {
  issues: [{ level: "ERROR", id: "wall-south", message: "ifc: IfcPositiveLengthMeasure.WR1" }],
  errors: 1,
  warnings: 0,
};

/** A copy of the project's validator files under a temporary root, to change one of them. */
function validatorCopy(): string {
  const root = temp();
  for (const f of VALIDATOR_FILES) {
    mkdirSync(dirname(join(root, f)), { recursive: true });
    cpSync(join(PROJECT_ROOT, f), join(root, f));
  }
  return root;
}

/** A fake validator that returns `result` and counts its calls. */
function fakeValidator(result: IfcValidation) {
  const calls: string[] = [];
  return {
    calls,
    validate: async (path: string): Promise<IfcValidation> => {
      calls.push(path);
      return structuredClone(result);
    },
  };
}

describe("validation cache key", () => {
  it("is the same for the same bytes and validator", () => {
    expect(cacheKey(bytes("ISO-10303-21; a"), "v1")).toBe(cacheKey(bytes("ISO-10303-21; a"), "v1"));
  });

  it("changes when one byte of the IFC changes", () => {
    expect(cacheKey(bytes("ISO-10303-21; a"), "v1")).not.toBe(cacheKey(bytes("ISO-10303-21; b"), "v1"));
  });

  it("changes when the validator changes", () => {
    expect(cacheKey(bytes("x"), "v1")).not.toBe(cacheKey(bytes("x"), "v2"));
  });

  it("follows validate.py, its lock file and the bridge that reads its output", () => {
    const root = validatorCopy();
    const before = validatorHash(root);
    expect(validatorHash(root)).toBe(before);
    expect(before).toBe(validatorHash(PROJECT_ROOT));
    writeFileSync(join(root, "validator/validate.py"), "# changed\n", { flag: "a" });
    const afterScript = validatorHash(root);
    expect(afterScript).not.toBe(before);
    writeFileSync(join(root, "validator/validate.py.lock"), "# changed\n", { flag: "a" });
    const afterLock = validatorHash(root);
    expect(afterLock).not.toBe(afterScript);
    // The bridge decides which findings are ERRORs: a record it wrote must not outlive a change to it.
    writeFileSync(join(root, "src/backend/ifc/validate.ts"), "// changed\n", { flag: "a" });
    expect(validatorHash(root)).not.toBe(afterLock);
  });
});

describe("validation cache records", () => {
  it("replays a recorded pass, warnings included", () => {
    const out = temp();
    expect(writeCached(out, "k1", PASS)).toBe(true);
    expect(writeCached(out, "k2", WARNED)).toBe(true);
    expect(readCached(out, "k1")).toEqual(PASS);
    expect(readCached(out, "k2")).toEqual(WARNED);
  });

  it("never records a result with an ERROR", () => {
    const out = temp();
    expect(writeCached(out, "k", FAILED)).toBe(false);
    // An error count with no ERROR issue (an unparseable line, say) is a failure too.
    expect(writeCached(out, "k", { issues: [], errors: 1, warnings: 0 })).toBe(false);
    // And an ERROR issue with an error count of 0.
    expect(writeCached(out, "k", { ...FAILED, errors: 0 })).toBe(false);
    expect(readCached(out, "k")).toBeUndefined();
  });

  it("treats a missing, truncated or failing record as a miss", () => {
    const out = temp();
    expect(readCached(out, "none")).toBeUndefined();
    mkdirSync(join(out, CACHE_DIR));
    writeFileSync(join(out, CACHE_DIR, "trunc.json"), '{"errors":0,"warn');
    expect(readCached(out, "trunc")).toBeUndefined();
    writeFileSync(join(out, CACHE_DIR, "bad.json"), JSON.stringify(FAILED));
    expect(readCached(out, "bad")).toBeUndefined();
  });

  it("keeps the most recently written records", () => {
    const dir = join(temp(), CACHE_DIR);
    mkdirSync(dir);
    for (let i = 0; i < 5; i++) {
      writeFileSync(join(dir, `${i}.json`), "{}");
      utimesSync(join(dir, `${i}.json`), 1000 + i, 1000 + i);
    }
    prune(dir, 3);
    expect(readdirSync(dir).sort()).toEqual(["2.json", "3.json", "4.json"]);
  });
});

describe("validateCached", () => {
  it("validates a new IFC and skips the validator for the same bytes after", async () => {
    const out = temp();
    const v = fakeValidator(WARNED);
    const ifc = join(out, "m.ifc");
    const first = await validateCached(bytes("one"), ifc, { cache: true }, v.validate);
    const second = await validateCached(bytes("one"), ifc, { cache: true }, v.validate);
    expect(v.calls).toEqual([ifc]);
    expect(first).toEqual({ ...WARNED, cached: false });
    expect(second).toEqual({ ...WARNED, cached: true });
    expect(readdirSync(join(out, CACHE_DIR))).toHaveLength(1);
  });

  it("validates again when the bytes change", async () => {
    const out = temp();
    const v = fakeValidator(PASS);
    const ifc = join(out, "m.ifc");
    await validateCached(bytes("one"), ifc, { cache: true }, v.validate);
    const changed = await validateCached(bytes("two"), ifc, { cache: true }, v.validate);
    expect(v.calls).toHaveLength(2);
    expect(changed.cached).toBe(false);
  });

  it("never lets a cached result hide a failure: a failed IFC is validated, and fails, every time", async () => {
    const out = temp();
    const v = fakeValidator(FAILED);
    const ifc = join(out, "m.ifc");
    const first = await validateCached(bytes("broken"), ifc, { cache: true }, v.validate);
    const second = await validateCached(bytes("broken"), ifc, { cache: true }, v.validate);
    expect(v.calls).toHaveLength(2);
    expect([first.errors, second.errors, second.cached]).toEqual([1, 1, false]);
    expect(readdirSync(out)).not.toContain(CACHE_DIR);
  });

  it("neither reads nor writes the cache when it is off", async () => {
    const out = temp();
    const ifc = join(out, "m.ifc");
    await validateCached(bytes("one"), ifc, { cache: true }, fakeValidator(PASS).validate);
    const v = fakeValidator(PASS);
    const off = await validateCached(bytes("one"), ifc, { cache: false }, v.validate);
    expect(v.calls).toEqual([ifc]);
    expect(off.cached).toBe(false);
    await validateCached(bytes("two"), ifc, { cache: false }, v.validate);
    expect(readdirSync(join(out, CACHE_DIR))).toHaveLength(1);
  });
});

describe("cacheDisabled", () => {
  it("is off by default, and on with the flag or ELMSTEAD_NO_VALIDATE_CACHE=1", () => {
    expect(cacheDisabled(new Set(), {})).toBe(false);
    expect(cacheDisabled(new Set(["--no-validate-cache"]), {})).toBe(true);
    expect(cacheDisabled(new Set(), { ELMSTEAD_NO_VALIDATE_CACHE: "1" })).toBe(true);
    expect(cacheDisabled(new Set(), { ELMSTEAD_NO_VALIDATE_CACHE: "0" })).toBe(false);
  });
});
