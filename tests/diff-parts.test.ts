/**
 * changedParts: the plan region a changed wall, slab, room or roof plane gained and the region it lost,
 * and the changes it leaves whole.
 */
import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import { addTo, mm, pt, recess, remove, replace, revise } from "../src/backend/model/index.js";
import { changedParts, type Region } from "../src/shared/diff/parts.js";
import {
  BuildingModelSchema,
  type BuildingModel,
  type Point,
  type Room,
  type Slab,
  type Wall,
} from "../src/shared/schema/schema.js";
import { roofedCottage } from "./support/roof.js";

const model = (source: unknown): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const base = () => model(cottage);
const ground = (m: BuildingModel) => m.storeys[0]!;
const wallOf = (m: BuildingModel, id: string) => ground(m).walls.find((w) => w.id === id)!;

/** The area of a region in mm², holes taken off. */
const ring = (r: Point[]) => {
  let a = 0;
  r.forEach((p, i) => {
    const q = r[(i + 1) % r.length]!;
    a += p.x * q.y - q.x * p.y;
  });
  return Math.abs(a) / 2;
};
const area = (rs: Region[]) =>
  rs.reduce((sum, [outer, ...holes]) => sum + ring(outer!) - holes.reduce((s, h) => s + ring(h), 0), 0);
const bounds = (rs: Region[]) => {
  const pts = rs.flatMap((r) => r.flat());
  return {
    x: [Math.min(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.x))],
    y: [Math.min(...pts.map((p) => p.y)), Math.max(...pts.map((p) => p.y))],
  };
};
/** `w` with its end moved `by` mm further along its own (axis-aligned) line, or sooner when negative. */
const slid = (w: Wall, by: number): Wall => ({
  ...w,
  end: pt(mm(w.end.x + Math.sign(w.end.x - w.start.x) * by), mm(w.end.y + Math.sign(w.end.y - w.start.y) * by)),
});

describe("changedParts", () => {
  it("gives a wall that ends sooner a lost region the width of the wall and no gained region", () => {
    const b = base();
    const w = wallOf(b, "wall-living-kitchen");
    const parts = changedParts(b, model(revise(b, [replace(slid(w, -1000))])));
    const p = parts["wall-living-kitchen"]!;
    expect(p.gained).toEqual([]);
    expect(area(p.lost)).toBeCloseTo(1000 * w.thickness, 0);
    expect(bounds(p.lost).x).toEqual([w.end.x - 1000, w.end.x]);
  });

  it("gives a wall extended along its line a gained region and no lost region", () => {
    const b = base();
    const w = wallOf(b, "wall-west");
    const parts = changedParts(b, model(revise(b, [replace(slid(w, 600))])));
    const p = parts["wall-west"]!;
    expect(p.lost).toEqual([]);
    // The end may run into a wall it meets, which already covers that corner.
    expect(area(p.gained)).toBeGreaterThan(0.5 * 600 * w.thickness);
    expect(area(p.gained)).toBeLessThanOrEqual(600 * w.thickness);
    // Its far end may run into the wall it meets, which already covers that corner.
    expect(bounds(p.gained).y[0]).toBe(w.end.y - 600);
    expect(bounds(p.gained).y[1]).toBeLessThanOrEqual(w.end.y);
  });

  it("gives a slab with a corner added that corner as its gained region", () => {
    const b = base();
    const slab = ground(b).slabs[0]!;
    const xs = slab.outline.map((p) => p.x);
    const ys = slab.outline.map((p) => p.y);
    const [x1, y1] = [Math.max(...xs), Math.max(...ys)];
    const bigger: Slab = {
      ...slab,
      outline: [
        ...slab.outline.slice(0, 2),
        pt(mm(x1 + 1000), mm(ys[1]!)),
        pt(mm(x1 + 1000), mm(y1)),
        ...slab.outline.slice(2),
      ],
    };
    const parts = changedParts(b, model(revise(b, [replace(bigger)])));
    expect(parts[slab.id]!.lost).toEqual([]);
    expect(area(parts[slab.id]!.gained)).toBeGreaterThan(0);
  });

  it("gives a room that shrinks the strip it lost", () => {
    const b = base();
    const room = ground(b).rooms[0]!;
    const inset = (p: Point, q: { x: number; y: number }): Point =>
      pt(mm(p.x + Math.sign(q.x - p.x) * 500), mm(p.y + Math.sign(q.y - p.y) * 500));
    const c = {
      x: room.outline.reduce((s, p) => s + p.x, 0) / room.outline.length,
      y: room.outline.reduce((s, p) => s + p.y, 0) / room.outline.length,
    };
    const smaller: Room = { ...room, outline: room.outline.map((p) => inset(p, c)) };
    const parts = changedParts(b, model(revise(b, [replace(smaller)])));
    expect(parts[room.id]!.gained).toEqual([]);
    expect(area(parts[room.id]!.lost)).toBeGreaterThan(0);
  });

  it("gives a roof plane with a notch cut from its outline the notch as its lost region", () => {
    const b = roofedCottage();
    const roof = ground(b).roofs!.find((r) => r.id === "roof-gable")!;
    const plane = roof.planes[0]!;
    const notched = {
      ...roof,
      planes: roof.planes.map((p, i) =>
        i === 0
          ? {
              ...plane,
              outline: [
                pt(mm(0), mm(0)),
                pt(mm(4000), mm(0)),
                pt(mm(4000), mm(2000)),
                pt(mm(3000), mm(2000)),
                pt(mm(3000), mm(4000)),
                pt(mm(4000), mm(4000)),
                pt(mm(4000), mm(6000)),
                pt(mm(0), mm(6000)),
              ],
            }
          : p,
      ),
    };
    const parts = changedParts(b, model(revise(b, [replace(notched)])));
    const p = parts[plane.id]!;
    expect(p.gained).toEqual([]);
    expect(area(p.lost)).toBe(1000 * 2000);
    expect(parts["roof-gable"]).toBeUndefined();
    expect(parts[roof.planes[1]!.id]).toBeUndefined();
  });

  it("leaves out of a lost region what an added wall covers, since the wall was split, not shortened", () => {
    const b = base();
    const w = wallOf(b, "wall-living-kitchen");
    const tail = { ...w, id: "wall-living-kitchen-tail", start: slid(w, -1000).end, end: w.end };
    const r = model(revise(b, [replace(slid(w, -1000)), addTo("storey-ground", { walls: [tail] })]));
    const p = changedParts(b, r)["wall-living-kitchen"]!;
    // The wall is still recorded as changed in footprint, but nothing of it is lost: the tail carries it.
    expect(p).toEqual({ gained: [], lost: [] });
  });

  it("leaves out of a slab's lost region what a neighbouring slab grew into", () => {
    const b = base();
    const [left, right] = [ground(b).slabs[0]!, ground(b).slabs[0]!];
    const xs = left.outline.map((p) => p.x);
    const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
    const ys = left.outline.map((p) => p.y);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const rect = (a: number, c: number) => [pt(mm(a), mm(y0)), pt(mm(c), mm(y0)), pt(mm(c), mm(y1)), pt(mm(a), mm(y1))];
    const two = model(
      revise(b, [
        replace({ ...left, outline: rect(x0, mid) }),
        addTo("storey-ground", { slabs: [{ ...right, id: "slab-right", outline: rect(mid, x1) }] }),
      ]),
    );
    // Then the right slab grows 1 m left into the left one, which shrinks by the same strip.
    const grown = model(
      revise(two, [
        replace({ ...left, outline: rect(x0, mid - 1000) }),
        replace({ ...right, id: "slab-right", outline: rect(mid - 1000, x1) }),
      ]),
    );
    const parts = changedParts(two, grown);
    // The strip is the left slab's loss and the right slab's gain, but the floor is still there.
    expect(parts[left.id]!.lost).toEqual([]);
    expect(parts["slab-right"]!.gained).toEqual([]);
  });

  it("leaves a wall whole when it also moved to another storey", () => {
    const b = base();
    const w = wallOf(b, "wall-living-kitchen");
    const upstairs = model(b).storeys[1]!.id;
    const r = model(revise(b, [remove("wall-living-kitchen"), addTo(upstairs, { walls: [slid(w, -1000)] })]));
    expect(changedParts(b, r)["wall-living-kitchen"]).toBeUndefined();
  });

  it("leaves a wall whole when a recess on it was added", () => {
    const b = base();
    const w = wallOf(b, "wall-south");
    const alcove = recess("recess-alcove", w, "north", mm(2800), { width: mm(700), depth: mm(100), height: mm(2000) });
    const r = model(revise(b, [replace(slid(w, -300)), addTo("storey-ground", { recesses: [alcove] })]));
    expect(changedParts(b, r)["wall-south"]).toBeUndefined();
  });

  describe("with a recess that was already on the wall", () => {
    const alcove = (w: Wall) =>
      recess("recess-alcove", w, "north", mm(2800), { width: mm(700), depth: mm(100), height: mm(2000) });
    const withRecess = () => {
      const b = base();
      return model(revise(b, [addTo("storey-ground", { recesses: [alcove(wallOf(b, "wall-south"))] })]));
    };

    it("lists parts for a slid wall when its recess did not change", () => {
      // The anchor for the two tests below: the slide alone has parts, so the recess edit is what makes it whole.
      const b = withRecess();
      const r = model(revise(b, [replace(slid(wallOf(b, "wall-south"), -300))]));
      expect(changedParts(b, r)["wall-south"]).toBeDefined();
    });

    it("leaves a wall whole when a recess on it was removed", () => {
      const b = withRecess();
      const r = model(revise(b, [replace(slid(wallOf(b, "wall-south"), -300)), remove("recess-alcove")]));
      expect(changedParts(b, r)["wall-south"]).toBeUndefined();
    });

    it("leaves a wall whole when a recess on it was widened", () => {
      const b = withRecess();
      const widened = { ...alcove(wallOf(b, "wall-south")), width: mm(900) };
      const r = model(revise(b, [replace(slid(wallOf(b, "wall-south"), -300)), replace(widened)]));
      expect(changedParts(b, r)["wall-south"]).toBeUndefined();
    });
  });

  it("leaves a wall whole when another field changed too", () => {
    const b = base();
    const w = wallOf(b, "wall-living-kitchen");
    const parts = changedParts(b, model(revise(b, [replace({ ...slid(w, -1000), thickness: mm(w.thickness + 50) })])));
    expect(parts["wall-living-kitchen"]).toBeUndefined();
  });

  it("leaves a wall whole when only a field other than its footprint changed", () => {
    const b = base();
    const w = wallOf(b, "wall-living-kitchen");
    const parts = changedParts(b, model(revise(b, [replace({ ...w, height: mm((w.height ?? 2400) + 100) })])));
    expect(parts).toEqual({});
  });

  it("lists nothing for a revision with no edits", () => {
    expect(changedParts(base(), model(revise(base(), [])))).toEqual({});
  });
});
