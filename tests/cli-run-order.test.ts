/**
 * Context models and revisions build concurrently (elm-99), run in this process (see runHere in
 * support/cli.ts): the output is the same, line for line, whatever finishes first, and a failing one
 * does not stop the others.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { inOrder, type CliDeps, type CliIo } from "../src/backend/cli/run.js";
import { output, runHere, useCli } from "./support/cli.js";

useCli();
afterEach(() => vi.unstubAllEnvs());

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** A CliIo that records every line, saying which stream it went to. */
function recordingIo(): { io: CliIo; lines: string[] } {
  const lines: string[] = [];
  return { io: { out: "", log: (l) => lines.push(`out ${l}`), error: (l) => lines.push(`err ${l}`) }, lines };
}

describe("inOrder", () => {
  it("prints each item's lines in the items' order, though the later ones finish first", async () => {
    const { io, lines } = recordingIo();
    const finished: number[] = [];
    const results = await inOrder([0, 1, 2, 3], io, async (i, held) => {
      held.log(`${i} start`);
      await sleep((3 - i) * 15);
      held.error(`${i} warn`);
      held.log(`${i} end`);
      finished.push(i);
      return i * 10;
    });
    expect(finished).toEqual([3, 2, 1, 0]);
    expect(results).toEqual([0, 10, 20, 30]);
    expect(lines).toEqual([0, 1, 2, 3].flatMap((i) => [`out ${i} start`, `err ${i} warn`, `out ${i} end`]));
  });

  it("prints an item as soon as it and every item before it have finished", async () => {
    const { io, lines } = recordingIo();
    let releaseLast!: () => void;
    const last = new Promise<void>((r) => (releaseLast = r));
    const done = inOrder([0, 1], io, async (i, held) => {
      held.log(`${i}`);
      if (i === 1) await last;
    });
    await sleep(10);
    expect(lines).toEqual(["out 0"]);
    releaseLast();
    await done;
    expect(lines).toEqual(["out 0", "out 1"]);
  });

  it("runs at most `limit` items at once", async () => {
    let running = 0;
    let most = 0;
    await inOrder(
      [1, 2, 3, 4, 5, 6],
      recordingIo().io,
      async () => {
        most = Math.max(most, ++running);
        await sleep(5);
        running--;
      },
      2,
    );
    expect(most).toBe(2);
  });
});

/** A stub verify that takes longer for the models listed first, so the later ones finish first. */
function reversedVerify(order: string[]): CliDeps["verifyIfc"] {
  return async (_model, _ifc, ifcPath, log) => {
    const name = ifcPath
      .split("/")
      .at(-1)!
      .replace(/\.ifc$/, "");
    const rank = order.indexOf(name);
    await sleep(rank < 0 ? 0 : (order.length - rank) * 10);
    log(`valid   ${name}`);
    return [];
  };
}

describe("concurrent builds", () => {
  it("prints the same lines, in the same order, whatever finishes first", async () => {
    const plain = await runHere(["build", "models/elmstead"], undefined, {
      verifyIfc: async (_m, _i, ifcPath, log) => {
        log(
          `valid   ${ifcPath
            .split("/")
            .at(-1)!
            .replace(/\.ifc$/, "")}`,
        );
        return [];
      },
    });
    expect(plain.status, output(plain)).toBe(0);
    const built = [...plain.stdout.matchAll(/^valid {3}(\S+)$/gm)].map((m) => m[1]!);
    // Elmstead builds 16 IFCs; the count is deliberately loose, so adding a model does not break an ordering test.
    expect(built.length).toBeGreaterThan(10);
    const reversed = await runHere(["build", "models/elmstead"], undefined, { verifyIfc: reversedVerify(built) });
    const lines = (s: string) => s.split("\n").map((l) => l.replace(/\/[^ ]*elmstead-cli-[^/]+\//g, "<out>/"));
    expect(lines(reversed.stdout)).toEqual(lines(plain.stdout));
    // Context models first, in reference order, then the model, then its revisions.
    expect(built[0]).toBe("02-Sevenoaks");
    expect(built.indexOf("elmstead")).toBeLessThan(built.indexOf("elmstead@garage-simple"));
    expect(built.indexOf("elmstead@garage-simple")).toBeLessThan(built.indexOf("elmstead@garage-simple@pitched-roof"));
  }, 120_000);

  describe("the validation cache switch", () => {
    /** The `cache` option each build's verify was given, by IFC name: context models, the model, revisions, nested revisions. */
    async function cacheOptions(args: string[]): Promise<Map<string, boolean | undefined>> {
      const given = new Map<string, boolean | undefined>();
      const r = await runHere(args, undefined, {
        verifyIfc: async (_m, _i, ifcPath, _log, options) => {
          given.set(ifcPath.split("/").at(-1)!, options?.cache);
          return [];
        },
      });
      expect(r.status, output(r)).toBe(0);
      return given;
    }

    it("reaches the builds of context models and revisions: --no-validate-cache turns the cache off in all of them", async () => {
      vi.stubEnv("ELMSTEAD_NO_VALIDATE_CACHE", "0"); // CI sets it to 1, which would hide a flag that was not passed on
      const given = await cacheOptions(["build", "models/elmstead", "--no-validate-cache"]);
      expect(given.size).toBeGreaterThan(10);
      expect([...given.values()].every((cache) => cache === false)).toBe(true);
    }, 120_000);

    it("leaves the cache on in every build without the flag", async () => {
      vi.stubEnv("ELMSTEAD_NO_VALIDATE_CACHE", "0");
      const given = await cacheOptions(["build", "models/elmstead"]);
      expect(given.size).toBeGreaterThan(10);
      expect([...given.values()].every((cache) => cache === true)).toBe(true);
    }, 120_000);
  });

  it("builds the other revisions when one fails, and exits 1", async () => {
    const r = await runHere(["build", "models/examples/example-cottage"], undefined, {
      verifyIfc: async (_m, _i, ifcPath) =>
        ifcPath.endsWith("example-cottage@furnished.ifc")
          ? [{ level: "ERROR", id: "x", message: "ifc: made to fail" }]
          : [],
    });
    expect(r.status).toBe(1);
    expect(r.files).toContain("example-cottage@landscaped.ifc");
    expect(r.files).toContain("example-cottage@rear-extension.ifc");
    expect(r.stdout).toContain("ERROR   x: ifc: made to fail");
  }, 120_000);
});
