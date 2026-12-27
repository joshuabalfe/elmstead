/**
 * What the CLI decides for a revision, run in this process (see runHere in support/cli.ts): where it
 * writes, which constraints it checks, its diff file and summary, and the Diff snapshots it asks
 * for. The real build and render of one revision are in cli.test.ts.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { output, runHere, tempOut, useCli, type Result } from "./support/cli.js";

useCli();

const cottage = "models/examples/example-cottage";
const rearExtension = `${cottage}/revisions/rear-extension.ts`;
const revised = "tests/fixtures/revised";

describe("CLI revisions", () => {
  it("builds a file revision under <model>@<revision>, leaving the base's outputs alone", async () => {
    const r = await runHere(["build", `${revised}/revisions/no-kitchen-window.ts`]);
    expect(r.status, output(r)).toBe(0);
    expect(r.files).toContain("revised@no-kitchen-window.building.json");
    expect(r.files).toContain("revised@no-kitchen-window.ifc");
    expect(r.files.filter((f) => !f.startsWith("revised@no-kitchen-window."))).toEqual([]);
    const json = JSON.parse(readFileSync(join(r.out, "revised@no-kitchen-window.building.json"), "utf8")) as {
      storeys: { openings: { id: string }[] }[];
    };
    expect(json.storeys[0]!.openings.map((o) => o.id)).not.toContain("window-kitchen");
  });

  it("builds a folder revision under its own name", async () => {
    const r = await runHere(["build", `${revised}/revisions/lean-to`, "--no-revisions"]);
    expect(r.status, output(r)).toBe(0);
    expect(r.files).toContain("revised@lean-to.building.json");
    expect(r.files).toContain("revised@lean-to.ifc");
    expect(r.files.filter((f) => !f.startsWith("revised@lean-to."))).toEqual([]);
  });

  it("rejects a revision whose storeys differ from its base's, writing nothing", async () => {
    const r = await runHere(["build", `${revised}/revisions/extra-storey.ts`]);
    expect(r.status).toBe(1);
    expect(output(r)).toContain("ERROR   storey-loft: storey is not in revised; a revision keeps its base's storeys");
    expect(r.files).toEqual([]);
  });

  it("checks a revision against its base's constraints when it has none of its own", async () => {
    const r = await runHere(["check", `${revised}/revisions/no-kitchen-window.ts`]);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("constr  tests/fixtures/revised/constraints.ts: 6 of 6 met\n");
  });

  it("fails a revision that breaks an inherited constraint, naming where to revise it", async () => {
    const r = await runHere(["build", `${revised}/revisions/no-east-wall.ts`]);
    expect(r.status).toBe(1);
    expect(output(r)).toContain(
      "ERROR   bathroom-corner-to-window-centre: wall-east is not in the model (room-bathroom); the revision can remove or replace it in tests/fixtures/revised/revisions/no-east-wall.constraints.ts",
    );
    expect(r.files).toEqual([]);
  });

  it("checks a revision's own constraints, counting its edits, and publishes them", async () => {
    const r = await runHere(["build", `${revised}/revisions/wide-window-revised`]);
    expect(r.status, output(r)).toBe(0);
    expect(r.stdout).toContain(
      "constr  tests/fixtures/revised/revisions/wide-window-revised/constraints.ts: 6 of 6 met (1 removed, 1 replaced, 1 added)",
    );
    const list = JSON.parse(readFileSync(join(r.out, "revised@wide-window-revised.constraints.json"), "utf8")) as {
      id: string;
      distance: number;
    }[];
    expect(list.map((c) => c.id)).toContain("living-window-from-east");
    expect(list.map((c) => c.id)).not.toContain("living-corner-to-window");
    expect(list.find((c) => c.id === "living-window-width")!.distance).toBe(1800);
  });

  it("reports a revision constraint edit that cannot be applied against its id", async () => {
    const r = await runHere(["check", `${revised}/revisions/unnoted.ts`]);
    expect(r.status).toBe(1);
    expect(output(r)).toContain(
      "ERROR   hall-width: revision: cannot remove constraint hall-width: say why in its note",
    );
    expect(output(r)).toContain(
      "FAILED  tests/fixtures/revised/revisions/unnoted.constraints.ts: constraints did not validate",
    );
  });
});

describe("CLI diff", () => {
  it("writes a revision's diff, file or folder, and none for a base model", async () => {
    const file = await runHere(["build", rearExtension]);
    expect(file.status, output(file)).toBe(0);
    const diff = JSON.parse(readFileSync(join(file.out, "example-cottage@rear-extension.diff.json"), "utf8")) as {
      base: string;
      revision: string;
      added: { id: string }[];
      removed: { id: string }[];
      changed: { id: string }[];
      parts: Record<string, { gained: unknown[]; lost: unknown[] }>;
    };
    expect(diff.base).toBe("example-cottage");
    expect(diff.revision).toBe("example-cottage@rear-extension");
    expect(diff.removed.map((e) => e.id)).toEqual(["wall-living-kitchen", "window-kitchen", "room-kitchen"]);
    expect(diff.changed.map((e) => e.id)).toEqual([
      "wall-bedroom-bathroom",
      "door-bedroom",
      "door-bathroom",
      "window-living",
      "room-living",
      "room-bedroom",
      "room-bathroom",
    ]);
    // The bedroom/bathroom wall moves 400 mm south: the strip it left is lost, the strip it entered gained.
    expect(Object.keys(diff.parts)).toContain("wall-bedroom-bathroom");
    expect(diff.parts["wall-bedroom-bathroom"]!.gained).not.toEqual([]);
    expect(diff.parts["wall-bedroom-bathroom"]!.lost).not.toEqual([]);
    const folder = await runHere(["build", `${revised}/revisions/lean-to`, "--no-revisions"]);
    expect(folder.files).toContain("revised@lean-to.diff.json");
    const base = await runHere(["build", cottage, "--no-revisions"]);
    expect(base.files.some((f) => f.endsWith(".diff.json"))).toBe(false);
  });

  it("writes a byte-identical diff on every build", async () => {
    const path = `${revised}/revisions/no-kitchen-window.ts`;
    const [a, b] = [await runHere(["build", path]), await runHere(["build", path])];
    const read = (r: Result) => readFileSync(join(r.out, "revised@no-kitchen-window.diff.json"), "utf8");
    expect(read(a)).toBe(read(b));
  });

  it("leaves an earlier diff file alone when a revision's build fails", async () => {
    const out = tempOut();
    const earlier = join(out, "revised@no-east-wall.diff.json");
    writeFileSync(earlier, "earlier\n");
    const r = await runHere(["build", `${revised}/revisions/no-east-wall.ts`], out);
    expect(r.status).toBe(1);
    expect(readFileSync(earlier, "utf8")).toBe("earlier\n");
  });

  it("prints the diff summary for a revision in build, check and all, without changing the exit status", async () => {
    const line = "diff    example-cottage@rear-extension: 6 added, 7 changed, 3 removed\n";
    for (const command of ["check", "build"]) {
      const r = await runHere([command, rearExtension]);
      expect(r.status, command).toBe(0);
      expect(r.stdout.split(line).length - 1, command).toBe(1);
    }
    const all = await runHere(["all", rearExtension, "--no-3d"]);
    expect(all.stdout.split(line).length - 1).toBe(1);
    expect((await runHere(["check", cottage])).stdout).not.toContain("diff    ");
  });
});

describe("CLI nested revisions", () => {
  const leanTo = `${revised}/revisions/lean-to`;

  it("builds a nested revision under <model>@<parent>@<revision>, diffed against its parent", async () => {
    const r = await runHere(["build", `${leanTo}/revisions/bench.ts`]);
    expect(r.status, output(r)).toBe(0);
    expect(r.files).toContain("revised@lean-to@bench.building.json");
    expect(r.files).toContain("revised@lean-to@bench.ifc");
    expect(r.files).toContain("revised@lean-to@bench.diff.json");
    expect(r.files.filter((f) => !f.startsWith("revised@lean-to@bench."))).toEqual([]);
    const diff = JSON.parse(readFileSync(join(r.out, "revised@lean-to@bench.diff.json"), "utf8")) as {
      base: string;
      revision: string;
      added: { id: string }[];
      removed: unknown[];
      changed: unknown[];
    };
    expect(diff.base).toBe("revised@lean-to");
    expect(diff.revision).toBe("revised@lean-to@bench");
    expect(diff.added.map((e) => e.id)).toEqual(["bench-lean-to"]);
    expect([diff.removed, diff.changed]).toEqual([[], []]);
    expect(r.stdout).toContain("diff    revised@lean-to@bench: 1 added, 0 changed, 0 removed\n");
    // Nothing between it and the model has a constraints file, so the model's apply.
    expect(r.stdout).toContain("constr  tests/fixtures/revised/constraints.ts: 6 of 6 met\n");
  });

  it("leaves a parent's nested revisions' outputs alone when the parent is built", async () => {
    const r = await runHere(["build", leanTo, "--no-revisions"]);
    expect(r.status, output(r)).toBe(0);
    expect(r.files.filter((f) => !f.startsWith("revised@lean-to."))).toEqual([]);
  });

  it("keeps a nested revision to its parent's storeys", async () => {
    const r = await runHere(["build", `${leanTo}/revisions/extra-storey.ts`]);
    expect(r.status).toBe(1);
    expect(output(r)).toContain(
      "ERROR   storey-loft: storey is not in revised@lean-to; a revision keeps its base's storeys",
    );
    expect(r.files).toEqual([]);
  });

  it("reports a broken parent's issues and that the revision's base did not validate, writing nothing", async () => {
    const r = await runHere(["build", `${leanTo}/revisions/broken/revisions/child.ts`]);
    expect(r.status).toBe(1);
    expect(output(r)).toContain("ERROR   wall-lean-to-south: revision: ");
    expect(output(r)).toContain(
      `ERROR   ${leanTo}/revisions/broken/revisions/child.ts: the revision's base, ${leanTo}/revisions/broken, did not validate`,
    );
    expect(r.files).toEqual([]);
  });

  it("checks a nested revision against its parent's constraints, or its own", async () => {
    const parent = `${revised}/revisions/wide-window-revised`;
    const inherits = await runHere(["check", `${parent}/revisions/inherits.ts`]);
    expect(inherits.status, output(inherits)).toBe(0);
    expect(inherits.stdout).toContain(`constr  ${parent}/constraints.ts: 6 of 6 met\n`);
    const own = await runHere(["check", `${parent}/revisions/own.ts`]);
    expect(own.status, output(own)).toBe(0);
    expect(own.stdout).toContain(
      `constr  ${parent}/revisions/own.constraints.ts: 5 of 5 met (1 removed, 0 replaced, 0 added)\n`,
    );
  });
});

describe("CLI Diff snapshots", () => {
  const missing = (base: string, how: string) =>
    `Diff snapshots drawn without removed elements: no ${base}.ifc yet — build ${how} first`;

  it("asks for the Diff views beside the plain ones, and warns until the revision's base is built", async () => {
    const out = tempOut();
    expect((await runHere(["build", rearExtension], out)).status).toBe(0);
    const alone = await runHere(["render", rearExtension], out);
    expect(alone.status, output(alone)).toBe(0);
    expect(output(alone)).toContain("Diff snapshots drawn without removed elements: no example-cottage.ifc yet");
    expect(alone.renders).toEqual([{ name: "example-cottage@rear-extension", out, diff: true }]);

    expect((await runHere(["build", cottage, "--no-revisions"], out)).status).toBe(0);
    const both = await runHere(["render", rearExtension], out);
    expect(both.status, output(both)).toBe(0);
    expect(output(both)).not.toContain("WARNING");
    expect(both.renders).toEqual([{ name: "example-cottage@rear-extension", out, diff: true }]);
  });

  it("names the parent to build for a nested revision, whose Diff is against its parent", async () => {
    const out = tempOut();
    const parent = `${revised}/revisions/lean-to`;
    const nested = `${parent}/revisions/terrace`;
    expect((await runHere(["build", nested, "--no-revisions"], out)).status).toBe(0);
    const alone = await runHere(["render", nested], out);
    expect(alone.status, output(alone)).toBe(0);
    expect(output(alone)).toContain(missing("revised@lean-to", parent));
    expect(alone.renders).toEqual([{ name: "revised@lean-to@terrace", out, diff: true }]);

    expect((await runHere(["build", parent, "--no-revisions"], out)).status).toBe(0);
    const both = await runHere(["render", nested], out);
    expect(output(both)).not.toContain("WARNING");
    expect(both.renders).toHaveLength(1);
  });

  it("draws no 3D, and warns of no base, when the revision has no IFC yet", async () => {
    const r = await runHere(["render", rearExtension]);
    expect(r.status).toBe(0);
    expect(output(r)).toContain("3D snapshots skipped: no IFC yet");
    expect(output(r)).not.toContain("Diff snapshots drawn");
    expect(r.renders).toEqual([]);
  });
});

describe("CLI building a model's revisions", () => {
  const cascade = "tests/fixtures/cascade";
  const built = ["cascade", "cascade@a-file", "cascade@b-nested", "cascade@b-nested@c-child"];
  const names = (files: string[]) => files.filter((f) => f.endsWith(".ifc")).map((f) => f.slice(0, -4));

  it("builds the revisions after the model, nested ones after their parent, and a bad one does not stop the rest", async () => {
    const r = await runHere(["build", cascade]);
    expect(r.status).toBe(1);
    expect(names(r.files)).toEqual(built);
    expect(r.stdout.indexOf("revision tests/fixtures/cascade/revisions/a-file.ts")).toBeGreaterThan(-1);
    expect(r.stdout.indexOf("revisions/b-nested: building")).toBeLessThan(
      r.stdout.indexOf("revisions/b-nested/revisions/c-child.ts: building"),
    );
    expect(output(r)).toContain("storey is not in cascade; a revision keeps its base's storeys");
    expect(output(r)).not.toContain("shared");
  });

  it("builds a revision's own revisions and not its siblings or its base", async () => {
    const r = await runHere(["build", `${cascade}/revisions/b-nested`]);
    expect(r.status, output(r)).toBe(0);
    expect(names(r.files)).toEqual(["cascade@b-nested", "cascade@b-nested@c-child"]);
  });

  it("builds the model alone with --no-revisions", async () => {
    const r = await runHere(["build", cascade, "--no-revisions"]);
    expect(r.status, output(r)).toBe(0);
    expect(names(r.files)).toEqual(["cascade"]);
  });

  it("builds revisions for all, and renders only the model it was given", async () => {
    const r = await runHere(["all", cascade]);
    expect(names(r.files)).toEqual(built);
    expect(r.renders.map((c) => c.name)).toEqual(["cascade"]);
  });

  it("does not build revisions for render or check", async () => {
    expect(names((await runHere(["check", cascade])).files)).toEqual([]);
    expect(names((await runHere(["render", cascade])).files)).toEqual([]);
  });

  it("builds none of the revisions when the model does not build, and says so", async () => {
    const r = await runHere(["build", cascade], tempOut(), {
      verifyIfc: async (_m, _i, ifcPath) =>
        ifcPath.endsWith("cascade.ifc") ? [{ level: "ERROR", id: "cascade.ifc", message: "not valid IFC" }] : [],
    });
    expect(r.status).toBe(1);
    expect(names(r.files)).toEqual(["cascade"]);
    expect(r.stdout).toContain("skipped 4 revisions of tests/fixtures/cascade: the model did not build");
  });

  it("says the revisions were skipped when the model never loads", async () => {
    const out = tempOut();
    const r = await runHere(["build", "tests/fixtures/cascade-broken"], out);
    expect(r.status).toBe(1);
    expect(r.stdout).toContain("skipped 1 revision of tests/fixtures/cascade-broken: the model did not build");
    expect(r.files).toEqual([]);
  });
});
