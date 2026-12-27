/**
 * A rolling door's leaf position across its wall (elm-94): `leafAt: { face, setback? }` stands its
 * guides and head `setback` back from that face, as a roller shutter fitted behind the opening.
 * Unset, the leaf stays centred in the wall, and every door draws and writes exactly as before.
 */
import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { checkModel } from "../src/backend/checks/model.js";
import { DOOR_BODY_DEPTH, doorLeafAcross } from "../src/shared/geometry/door.js";
import { faceOffsets } from "../src/shared/geometry/wall.js";
import { renderPlan } from "../src/shared/render/plan.js";
import { mm } from "../src/backend/model/index.js";
import {
  BuildingModelSchema,
  DoorSchema,
  type BuildingModel,
  type Door,
  type Wall,
} from "../src/shared/schema/schema.js";

const doorBase = {
  kind: "door" as const,
  id: "door-test",
  wallId: "wall-test",
  offsetAlongWall: mm(0),
  width: mm(3000),
  height: mm(2200),
  sillHeight: mm(0),
};

/** The cottage with its first door rolling, and its host wall. */
function rolling(leafAt?: Door["leafAt"]): { m: BuildingModel; d: Door; w: Wall } {
  const m = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
  const storey = m.storeys[0]!;
  const d = storey.openings.find((o): o is Door => o.kind === "door" && !o.doorway)!;
  d.rolling = true;
  delete d.swing;
  delete d.componentId;
  if (leafAt) d.leafAt = leafAt;
  return { m, d, w: storey.walls.find((w) => w.id === d.wallId)! };
}

/** A door's placement in its opening's frame, from the IFC: (x along, y across), in the file's units. */
function doorPlacement(text: string, id: string): { x: number; y: number } {
  const lines = new Map(
    text
      .split("\n")
      .map((l) => l.match(/^#(\d+)=(.*);$/))
      .filter((m): m is RegExpMatchArray => !!m)
      .map((m) => [m[1]!, m[2]!]),
  );
  const ref = (s: string, i: number) => s.match(/#(\d+)/g)![i]!.slice(1);
  const door = [...lines.values()].find((l) => l.startsWith("IFCDOOR(") && l.includes(`'${id}'`))!;
  const placement = lines.get(ref(door, 0))!; // IFCLOCALPLACEMENT(#parent,#axis)
  const axis = lines.get(ref(placement, 1))!; // IFCAXIS2PLACEMENT3D(#point,...)
  const [x, y] = lines
    .get(ref(axis, 0))!
    .match(/\(\(([^)]*)\)\)/)![1]!
    .split(",")
    .map(Number);
  return { x: x!, y: y! };
}

const ifcText = async (m: BuildingModel) => new TextDecoder().decode(await writeIfc(m, { fileName: "t.ifc" }));
const doorGroup = (svg: string, id: string) =>
  svg.match(new RegExp(`<g class="door" data-id="${id}"[^>]*>[\\s\\S]*?</g>`))?.[0] ?? "";

describe("a rolling door's leaf position", () => {
  it("validates on a rolling door only", () => {
    expect(DoorSchema.parse({ ...doorBase, rolling: true, leafAt: { face: "left" } })).toMatchObject({
      leafAt: { face: "left" },
    });
    expect(DoorSchema.parse({ ...doorBase, rolling: true, leafAt: { face: "right", setback: 100 } })).toMatchObject({
      leafAt: { face: "right", setback: 100 },
    });
    expect(() => DoorSchema.parse({ ...doorBase, leafAt: { face: "left" } })).toThrow(/only a rolling door/);
    expect(() => DoorSchema.parse({ ...doorBase, sliding: true, leafAt: { face: "left" } })).toThrow();
    expect(() => DoorSchema.parse({ ...doorBase, rolling: true, leafAt: { face: "top" } })).toThrow();
  });

  it("stands the body against the face, setback back from it, or centred when unset", () => {
    for (const justification of ["left", "right", "centre"] as const) {
      const w = { thickness: mm(450), justification };
      const { left, right } = faceOffsets(w);
      expect(doorLeafAcross(w, {})).toBe((left + right) / 2);
      expect(doorLeafAcross(w, { leafAt: { face: "left" } })).toBe(left - DOOR_BODY_DEPTH / 2);
      expect(doorLeafAcross(w, { leafAt: { face: "right", setback: mm(100) } })).toBe(
        right + 100 + DOOR_BODY_DEPTH / 2,
      );
    }
  });

  it("moves the IFC leaf to that depth; a door without it keeps its centred placement", async () => {
    const plain = rolling();
    const at = rolling({ face: "left", setback: mm(20) });
    const p0 = doorPlacement(await ifcText(plain.m), plain.d.id);
    const p1 = doorPlacement(await ifcText(at.m), at.d.id);
    const scale = p0.x / (plain.d.width / 2); // the file's length unit per mm
    expect(p0.y / scale).toBeCloseTo(doorLeafAcross(plain.w, plain.d), 6);
    expect(p1.y / scale).toBeCloseTo(doorLeafAcross(at.w, at.d), 6);
    expect(p1.y).not.toBeCloseTo(p0.y, 6);
  });

  it("draws the plan curtain at the leaf's depth: against either face, equally either side of the middle", () => {
    /** The curtain line's start, in plan px. */
    const start = (leafAt?: Door["leafAt"]) => {
      const { m, d } = rolling(leafAt);
      const g = doorGroup(renderPlan(m, m.storeys[0]!, { ids: false }), d.id);
      expect(g).toContain('data-rolling="true"');
      const [x1, y1] = [/x1="([-\d.]+)"/, /y1="([-\d.]+)"/].map((r) => Number(g.match(r)![1]));
      return { x: x1!, y: y1! };
    };
    const mid = start();
    const [l, r] = [start({ face: "left" }), start({ face: "right" })];
    expect(Math.hypot(l.x - mid.x, l.y - mid.y)).toBeGreaterThan(1);
    expect(l.x - mid.x).toBeCloseTo(mid.x - r.x, 1);
    expect(l.y - mid.y).toBeCloseTo(mid.y - r.y, 1);
  });

  it("reports a leaf that would stand outside its wall, and accepts one that fits", () => {
    const fits = rolling({ face: "left", setback: mm(0) });
    expect(checkModel(fits.m).filter((i) => i.id === fits.d.id && i.level === "ERROR")).toEqual([]);
    const over = rolling({ face: "left", setback: mm(fits.w.thickness) });
    expect(
      checkModel(over.m)
        .filter((i) => i.id === over.d.id)
        .map((i) => i.message),
    ).toContainEqual(expect.stringMatching(/stands 70 mm outside the \d+ mm wall/));
  });
});
