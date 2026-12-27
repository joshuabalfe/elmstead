/**
 * A door's leaf position across its wall (elm-94): `leafAt: { face, setback? }` stands its 70 mm
 * body `setback` back from that face, such as a door flush with the face it opens towards or a
 * roller shutter fitted behind the opening. Unset, the leaf stays centred in the wall, and every
 * door draws and writes exactly as before.
 */
import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { checkModel } from "../src/backend/checks/model.js";
import { doorBodyDepth, doorLeafAcross } from "../src/shared/geometry/door.js";
import { faceOffsets } from "../src/shared/geometry/wall.js";
import { renderPlan } from "../src/shared/render/plan.js";
import { leafAt as leafAtFor, mm } from "../src/backend/model/index.js";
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

type Kind = "rolling" | "hinged" | "sliding";

/** The cottage with its first door made `kind`, optionally placed by `leafAt`, and its host wall. */
function withDoor(kind: Kind, leafAt?: Door["leafAt"]): { m: BuildingModel; d: Door; w: Wall } {
  const m = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
  const storey = m.storeys[0]!;
  const d = storey.openings.find((o): o is Door => o.kind === "door" && !o.doorway)!;
  delete d.componentId;
  if (kind === "rolling") d.rolling = true;
  if (kind === "sliding") d.sliding = true;
  if (kind === "hinged") d.swing = { hinge: "start", side: "left" };
  else delete d.swing;
  if (leafAt) d.leafAt = leafAt;
  return { m, d, w: storey.walls.find((w) => w.id === d.wallId)! };
}
const rolling = (leafAt?: Door["leafAt"]) => withDoor("rolling", leafAt);

/** Every number in a door's plan group, in order: its lines' and polygons' coordinates. */
const numbers = (g: string) => [...g.matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));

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

describe("a door's leaf position", () => {
  it("validates on any door with a leaf, and not on a doorway", () => {
    expect(DoorSchema.parse({ ...doorBase, rolling: true, leafAt: { face: "left" } })).toMatchObject({
      leafAt: { face: "left" },
    });
    expect(DoorSchema.parse({ ...doorBase, rolling: true, leafAt: { face: "right", setback: 100 } })).toMatchObject({
      leafAt: { face: "right", setback: 100 },
    });
    expect(DoorSchema.parse({ ...doorBase, leafAt: { face: "left" } })).toMatchObject({ leafAt: { face: "left" } });
    expect(DoorSchema.parse({ ...doorBase, sliding: true, leafAt: { face: "right" } })).toMatchObject({
      sliding: true,
    });
    expect(() => DoorSchema.parse({ ...doorBase, doorway: true, leafAt: { face: "left" } })).toThrow(
      /a doorway has no leaf/,
    );
    expect(() => DoorSchema.parse({ ...doorBase, rolling: true, leafAt: { face: "top" } })).toThrow();
  });

  it("stands the body against the face, setback back from it, or centred when unset", () => {
    // The body is the 70 mm frame with one, the 50 mm leaf alone without (review).
    expect([doorBodyDepth(true), doorBodyDepth(false)]).toEqual([70, 50]);
    for (const justification of ["left", "right", "centre"] as const)
      for (const framed of [true, false]) {
        const w = { thickness: mm(450), justification };
        const { left, right } = faceOffsets(w);
        const body = doorBodyDepth(framed);
        expect(doorLeafAcross(w, {}, framed)).toBe((left + right) / 2);
        expect(doorLeafAcross(w, { leafAt: { face: "left" } }, framed)).toBe(left - body / 2);
        expect(doorLeafAcross(w, { leafAt: { face: "right", setback: mm(100) } }, framed)).toBe(right + 100 + body / 2);
      }
  });

  it.each(["rolling", "hinged", "sliding"] as const)(
    "moves a %s door's IFC leaf to that depth; without it the placement stays centred",
    async (kind) => {
      const plain = withDoor(kind);
      const at = withDoor(kind, { face: "left", setback: mm(20) });
      const p0 = doorPlacement(await ifcText(plain.m), plain.d.id);
      const p1 = doorPlacement(await ifcText(at.m), at.d.id);
      const scale = p0.x / (plain.d.width / 2); // the file's length unit per mm
      // The cottage door here has no design, so no frame: its body is the 50 mm leaf.
      expect(p0.y / scale).toBeCloseTo(doorLeafAcross(plain.w, plain.d, false), 6);
      expect(p1.y / scale).toBeCloseTo(doorLeafAcross(at.w, at.d, false), 6);
      expect(p1.y).not.toBeCloseTo(p0.y, 6);
    },
  );

  it("puts a frameless flush door's IFC leaf on the face the plan hinges it on (review)", async () => {
    const { m, d, w } = withDoor("hinged", { face: "left" });
    const p = doorPlacement(await ifcText(m), d.id);
    const scale = doorPlacement(await ifcText(withDoor("hinged").m), d.id).x / (d.width / 2);
    // The leaf's 50 mm body ends exactly on the wall's left face, where the plan symbol hinges.
    expect(p.y / scale + doorBodyDepth(false) / 2).toBeCloseTo(faceOffsets(w).left, 6);
  });

  it("hinges a hinged door's plan symbol on its own body's face, not the wall's, when it sets leafAt", () => {
    const sym = (leafAt?: Door["leafAt"]) => {
      const { m, d, w } = withDoor("hinged", leafAt);
      return { g: doorGroup(renderPlan(m, m.storeys[0]!, { ids: false }), d.id), w };
    };
    const plain = sym();
    // Flush with the face it opens towards: the hinge sits on that face, as without leafAt.
    expect(sym({ face: "left" }).g).toEqual(plain.g);
    // Set back from it, or against the other face: the hinge moves into the wall.
    expect(sym({ face: "left", setback: mm(30) }).g).not.toEqual(plain.g);
    expect(sym({ face: "right" }).g).not.toEqual(plain.g);
  });

  it("draws a sliding door's tracks in the half of the wall by its leaf, or across it all without leafAt", () => {
    const sym = (leafAt?: Door["leafAt"]) => {
      const { m, d } = withDoor("sliding", leafAt);
      return doorGroup(renderPlan(m, m.storeys[0]!, { ids: false }), d.id);
    };
    const [plain, l, r] = [sym(), sym({ face: "left" }), sym({ face: "right" })];
    for (const g of [l, r]) expect(g).toContain('data-sliding="true"');
    expect(l).not.toEqual(plain);
    expect(r).not.toEqual(plain);
    expect(l).not.toEqual(r);
    // The same number of tracks and ticks, only moved.
    expect(numbers(l).length).toBe(numbers(plain).length);
  });

  it("turns a compass face into the schema's side, as swing() does", () => {
    const { w } = rolling();
    const left = leafAtFor(w, { face: "left", setback: mm(10) });
    expect(left).toEqual({ face: "left", setback: 10 });
    const dir = { x: w.end.x - w.start.x, y: w.end.y - w.start.y };
    if (dir.x !== 0 && dir.y !== 0) return; // a diagonal wall has no compass faces
    // Left of the wall's direction, as a compass word.
    const leftCompass = dir.x > 0 ? "north" : dir.x < 0 ? "south" : dir.y > 0 ? "west" : "east";
    expect(leafAtFor(w, { face: leftCompass })).toEqual({ face: "left" });
    const along = dir.x !== 0 ? (dir.x > 0 ? "east" : "west") : dir.y > 0 ? "north" : "south";
    expect(() => leafAtFor(w, { face: along })).toThrow(/runs along/);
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
    ).toContainEqual(expect.stringMatching(/50 mm deep, stands 50 mm outside the \d+ mm wall/));
  });
});
