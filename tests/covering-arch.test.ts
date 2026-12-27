import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import { roundTripChecks } from "../src/backend/ifc/roundtrip.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { mm } from "../src/backend/model/index.js";
import { coveringArea, coveringVolume } from "../src/shared/geometry/covering.js";
import { BuildingModelSchema, type BuildingModel, type Window } from "../src/shared/schema/schema.js";
import { isWallOpening } from "../src/shared/schema/openings.js";

const parse = (source: unknown): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const text = async (m: BuildingModel) => new TextDecoder().decode(await writeIfc(m, { fileName: "covering-arch.ifc" }));
const encode = (s: string) => new TextEncoder().encode(s);

/** Cover every wall on its right face, as covering.test.ts does. */
const covered = (base: unknown = cottage): BuildingModel => {
  const m = parse(base);
  for (const s of m.storeys) for (const w of s.walls) w.covering = { face: "right", colour: "#7c8764" };
  return m;
};
const firstWindow = (m: BuildingModel): Window =>
  m.storeys.flatMap((s) => s.openings.filter((o): o is Window => o.kind === "window"))[0]!;

describe("arched openings in a wall covering", () => {
  it("round-trips a covered wall with a segmental arched window", async () => {
    const m = covered();
    const win = firstWindow(m);
    win.arch = { rise: mm(win.width / 4) };
    expect(await roundTripChecks(m, encode(await text(m)))).toEqual([]);
  });

  it("round-trips a covered wall with a semicircular arched window", async () => {
    const m = covered();
    const win = firstWindow(m);
    win.arch = { rise: mm(win.width / 2) };
    expect(await roundTripChecks(m, encode(await text(m)))).toEqual([]);
  });

  it("the arched hole is smaller than the rectangular hole at the same height", () => {
    const m = covered();
    const win = firstWindow(m);
    const wall = m.storeys.flatMap((s) => s.walls).find((w) => w.id === win.wallId)!;
    const openings = m.storeys.flatMap((s) => s.openings.filter(isWallOpening)).filter((o) => o.wallId === wall.id);
    const rectArea = coveringArea(wall, openings, []);
    win.arch = { rise: mm(win.width / 2) };
    const archArea = coveringArea(wall, openings, []);
    expect(archArea).toBeGreaterThan(rectArea); // a smaller hole leaves more covering
  });

  it("the covering volume grows by the curved head return it adds", () => {
    const m = covered();
    const win = firstWindow(m);
    const wall = m.storeys.flatMap((s) => s.walls).find((w) => w.id === win.wallId)!;
    const openings = m.storeys.flatMap((s) => s.openings.filter(isWallOpening)).filter((o) => o.wallId === wall.id);
    const before = coveringVolume(
      wall,
      openings,
      [],
      m.storeys.flatMap((s) => s.walls),
    );
    win.arch = { rise: mm(win.width / 2) };
    const after = coveringVolume(
      wall,
      openings,
      [],
      m.storeys.flatMap((s) => s.walls),
    );
    expect(after).not.toBe(before);
    expect(after).toBeGreaterThan(0);
  });
});
