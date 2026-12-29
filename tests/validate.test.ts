/**
 * Validator bridge: non-JSON output, truncated JSON, wrong-shaped lines, summary defaults, crash
 * status and exit 1 with findings (fake `uv`); several files in one run, and the pool of long-lived
 * validators (fake ones, elm-99).
 */
import { spawn } from "node:child_process";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  createValidatorPool,
  validateIfc,
  validateIfcs,
  type IfcValidation,
  type StartValidator,
} from "../src/backend/ifc/validate.js";

/** Run validateIfc with a fake `uv` first on PATH; the PATH stays put until the child has run. */
async function withFakeUv(script: string): Promise<IfcValidation> {
  return (await withFakeUvOn(script, undefined))[0]!;
}

/** Run validateIfcs on `paths` (validateIfc on "t.ifc" when undefined) with a fake `uv` first on PATH. */
async function withFakeUvOn(script: string, paths: string[] | undefined): Promise<IfcValidation[]> {
  const dir = mkdtempSync(join(tmpdir(), "elmstead-uv-"));
  const oldPath = process.env.PATH;
  try {
    const uv = join(dir, "uv");
    writeFileSync(uv, `#!/bin/sh\n${script}\n`);
    chmodSync(uv, 0o755);
    process.env.PATH = `${dir}:${oldPath ?? ""}`;
    return paths ? await validateIfcs(paths) : [await validateIfc("t.ifc")];
  } finally {
    process.env.PATH = oldPath;
    rmSync(dir, { recursive: true, force: true });
  }
}

describe("validateIfc", () => {
  it("reports a non-JSON stdout line as an ERROR and still reads the summary", async () => {
    const v = await withFakeUv(
      `printf '%s\\n' 'warning: something changed'\nprintf '%s\\n' '{"level":"SUMMARY","errors":0,"warnings":0}'`,
    );
    expect(v.issues).toEqual([
      { level: "ERROR", id: "t.ifc", message: "validator output is not JSON: warning: something changed" },
    ]);
    expect([v.errors, v.warnings]).toEqual([1, 0]);
  });

  it("quotes truncated JSON instead of throwing", async () => {
    const v = await withFakeUv(
      `printf '%s\\n' '{"level":"ERROR","id":"wall'\nprintf '%s\\n' '{"level":"SUMMARY","errors":0,"warnings":0}'`,
    );
    expect(v.issues[0]).toMatchObject({ level: "ERROR", id: "t.ifc" });
    expect(v.issues[0]!.message).toContain('{"level":"ERROR","id":"wall');
    expect(v.errors).toBe(1);
  });

  it("reports valid JSON of the wrong shape as an ERROR and still reads the summary", async () => {
    const v = await withFakeUv(
      `printf '%s\\n' '[1]'\nprintf '%s\\n' '{"level":5}'\nprintf '%s\\n' '{"level":"SUMMARY","errors":2,"warnings":0}'\nexit 1`,
    );
    expect(v.issues).toEqual([
      { level: "ERROR", id: "t.ifc", message: "validator line has an unexpected shape: [1]" },
      { level: "ERROR", id: "t.ifc", message: 'validator line has an unexpected shape: {"level":5}' },
    ]);
    expect([v.errors, v.warnings]).toEqual([4, 0]);
  });

  it("counts a summary with no counts as zero errors and warnings", async () => {
    const v = await withFakeUv(`printf '%s\\n' '{"level":"SUMMARY"}'`);
    expect(v.issues).toEqual([]);
    expect([v.errors, v.warnings]).toEqual([0, 0]);
  });

  it("rejects a summary whose counts are not numbers, so the run counts as crashed", async () => {
    const v = await withFakeUv(`printf '%s\\n' '{"level":"SUMMARY","errors":"3","warnings":0}'`);
    expect(v.issues[0]!.message).toBe(
      'validator line has an unexpected shape: {"level":"SUMMARY","errors":"3","warnings":0}',
    );
    expect(v.issues.at(-1)!.message).toContain("validator crashed (exit 0)");
    expect(v.errors).toBe(2);
  });

  it("reports an unexpected exit status without a summary with stderr", async () => {
    const v = await withFakeUv(`printf '%s\\n' 'boom one' >&2\nprintf '%s\\n' 'boom two' >&2\nexit 2`);
    expect(v.issues.at(-1)!.message).toContain("validator crashed (exit 2)");
    expect(v.issues.at(-1)!.message).toContain("boom one");
    expect(v.errors).toBe(1);
  });

  it("accepts exit 1 when the summary reports findings", async () => {
    const v = await withFakeUv(
      `printf '%s\\n' '{"level":"ERROR","id":"wall-south","entity":null,"message":"bad"}'\nprintf '%s\\n' '{"level":"SUMMARY","errors":1,"warnings":0}'\nexit 1`,
    );
    expect(v.issues).toEqual([{ level: "ERROR", id: "wall-south", message: "ifc: bad" }]);
    expect([v.errors, v.warnings]).toEqual([1, 0]);
  });

  it("reports a non-0/1 exit even when a summary was printed", async () => {
    const v = await withFakeUv(
      `printf '%s\\n' '{"level":"SUMMARY","errors":0,"warnings":0}'\nprintf '%s\\n' 'internal error' >&2\nexit 3`,
    );
    expect(v.issues.at(-1)!.message).toContain("validator exited with status 3");
    expect(v.errors).toBe(1);
  });
});

describe("validateIfcs", () => {
  const line = (o: object): string => `printf '%s\\n' '${JSON.stringify(o)}'`;

  it("splits one run's output by the file each line names", async () => {
    const [a, b] = await withFakeUvOn(
      [
        line({ file: "a.ifc", level: "SUMMARY", errors: 0, warnings: 0 }),
        line({ file: "b.ifc", level: "ERROR", id: "wall-south", entity: null, message: "bad" }),
        line({ file: "b.ifc", level: "SUMMARY", errors: 1, warnings: 0 }),
        "exit 1",
      ].join("\n"),
      ["a.ifc", "b.ifc"],
    );
    expect(a).toEqual({ issues: [], errors: 0, warnings: 0 });
    expect(b).toEqual({ issues: [{ level: "ERROR", id: "wall-south", message: "ifc: bad" }], errors: 1, warnings: 0 });
  });

  it("reports a file with no summary as crashed, and the others normally", async () => {
    const [a, b] = await withFakeUvOn(
      [
        line({ file: "a.ifc", level: "SUMMARY", errors: 0, warnings: 0 }),
        "printf '%s\\n' 'Segmentation fault' >&2",
        "exit 139",
      ].join("\n"),
      ["a.ifc", "b.ifc"],
    );
    expect(b!.issues.at(-1)!.message).toContain("validator crashed (exit 139)");
    expect(b!.errors).toBe(1);
    // The run as a whole still exited badly, so the file that finished is not passed either.
    expect(a!.errors).toBe(1);
    expect(a!.issues.at(-1)!.message).toContain("validator exited with status 139");
  });

  it("reports a line that names no file it was given against every file", async () => {
    const results = await withFakeUvOn(
      [
        "printf '%s\\n' 'stray output'",
        line({ file: "a.ifc", level: "SUMMARY", errors: 0, warnings: 0 }),
        line({ file: "b.ifc", level: "SUMMARY", errors: 0, warnings: 0 }),
      ].join("\n"),
      ["a.ifc", "b.ifc"],
    );
    for (const r of results) {
      expect(r.errors).toBe(1);
      expect(r.issues[0]!.message).toBe("validator output is not JSON: stray output");
    }
  });

  it("passes every path to one run", async () => {
    // The fake prints a summary for each argument after the script path.
    const results = await withFakeUvOn(
      `shift 3\nfor f in "$@"; do printf '{"file":"%s","level":"SUMMARY","errors":0,"warnings":0}\\n' "$f"; done`,
      ["a.ifc", "b.ifc", "c.ifc"],
    );
    expect(results.map((r) => r.errors)).toEqual([0, 0, 0]);
  });
});

describe("createValidatorPool", () => {
  /** A fake long-lived validator: a shell loop reading one path per line, its script told which. */
  const fake =
    (script: string, started: string[] = []): StartValidator =>
    () => {
      started.push("started");
      return spawn("sh", ["-c", script]);
    };
  /** Answer each path with a summary, one warning naming the path first. */
  const ANSWER = `while IFS= read -r p; do printf '{"file":"%s","level":"WARNING","id":"%s","message":"seen"}\n{"file":"%s","level":"SUMMARY","errors":0,"warnings":1}\n' "$p" "$p" "$p"; done`;

  it("answers each file with its own lines, from one validator", async () => {
    const started: string[] = [];
    const validate = createValidatorPool(1, fake(ANSWER, started));
    const [a, b] = await Promise.all([validate("a.ifc"), validate("b.ifc")]);
    const c = await validate("c.ifc");
    expect(started).toHaveLength(1);
    expect(a).toEqual({ issues: [{ level: "WARNING", id: "a.ifc", message: "ifc: seen" }], errors: 0, warnings: 1 });
    expect([b!.issues[0]!.id, c.issues[0]!.id]).toEqual(["b.ifc", "c.ifc"]);
  });

  it("starts another validator while every one is busy, up to its size", async () => {
    const started: string[] = [];
    const slow = `while IFS= read -r p; do sleep 0.2; printf '{"file":"%s","level":"SUMMARY","errors":0,"warnings":0}\n' "$p"; done`;
    const validate = createValidatorPool(2, fake(slow, started));
    await Promise.all(["a", "b", "c", "d"].map((f) => validate(`${f}.ifc`)));
    expect(started).toHaveLength(2);
  });

  it("reports only the file a validator died on as crashed, and sends the files queued behind it to a new one", async () => {
    const started: string[] = [];
    // Each validator answers the paths it is sent, except bad.ifc, on which it dies.
    const diesOnBad = `while IFS= read -r p; do if [ "$p" = bad.ifc ]; then echo 'Segmentation fault' >&2; exit 139; fi; printf '{"file":"%s","level":"SUMMARY","errors":0,"warnings":0}\n' "$p"; done`;
    const validate = createValidatorPool(1, fake(diesOnBad, started));
    const [a, bad, c, d] = await Promise.all(["a", "bad", "c", "d"].map((f) => validate(`${f}.ifc`)));
    expect(bad!.issues.at(-1)!.message).toBe("validator crashed (exit 139): Segmentation fault");
    expect([a, c, d].map((v) => v!.errors)).toEqual([0, 0, 0]);
    expect(started).toHaveLength(2);
  });

  it("reports the file waiting on a validator that dies as crashed, and starts a new one for the next", async () => {
    const started: string[] = [];
    // Answers the first file, then dies on the second.
    const dies = `IFS= read -r p; printf '{"file":"%s","level":"SUMMARY","errors":0,"warnings":0}\n' "$p"; IFS= read -r p; echo 'Segmentation fault' >&2; exit 139`;
    const validate = createValidatorPool(1, fake(dies, started));
    const [a, b] = await Promise.all([validate("a.ifc"), validate("b.ifc")]);
    expect(a!.errors).toBe(0);
    expect(b!.errors).toBe(1);
    expect(b!.issues.at(-1)!.message).toBe("validator crashed (exit 139): Segmentation fault");
    expect((await validate("c.ifc")).errors).toBe(0);
    expect(started).toHaveLength(2);
  });

  it("reports a line that is not JSON, or is for another file, against the file it came with", async () => {
    const odd = `while IFS= read -r p; do echo 'warning: something changed'; printf '{"file":"other.ifc","level":"WARNING","message":"x"}\n{"file":"%s","level":"SUMMARY","errors":0,"warnings":0}\n' "$p"; done`;
    const v = await createValidatorPool(1, fake(odd))("a.ifc");
    expect(v.errors).toBe(2);
    expect(v.issues.map((i) => i.message)).toEqual([
      "validator output is not JSON: warning: something changed",
      'validator line is for another file: {"file":"other.ifc","level":"WARNING","message":"x"}',
    ]);
  });

  it("reports uv missing against the file", async () => {
    const v = await createValidatorPool(1, () => spawn("elmstead-no-such-uv", []))("a.ifc");
    expect(v.issues).toEqual([
      { level: "ERROR", id: "a.ifc", message: "could not run uv — install it with: brew install uv" },
    ]);
  });

  it("refuses a path with a line break, which would split into two requests", async () => {
    const v = await createValidatorPool(1, fake(ANSWER))("a\nb.ifc");
    expect(v.errors).toBe(1);
  });
});
