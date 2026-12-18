/**
 * The dining extension (elm-83): a two-storey infill behind the house, between the stairwell
 * extension's compass-north face and the end wall. Pins the massing against the parent's own
 * faces, the flat roof's clearance under the first-floor sill, the trimmed patio and boundary
 * (gate included), and that nothing measured moved.
 */
import { describe, expect, it } from "vitest";
import parent from "../models/elmstead/revisions/stairwell-extension/index.js";
import rev from "../models/elmstead/revisions/stairwell-extension/revisions/dining-extension/index.js";
import { coreW, plotBoundaryY } from "../models/elmstead/shared.js";
import { gardenOuterX } from "../models/elmstead/garden.js";
import { checkModel } from "../src/backend/checks/model.js";
import { faceOffsets, wallLength, wallPoint, wallSegmentFootprint } from "../src/shared/geometry/wall.js";
import {
  add,
  divRound,
  doorOf,
  face,
  mm,
  openingOf,
  pt,
  roomOf,
  slabOf,
  storeyOf,
  sub,
  wallOf,
  windowOf,
} from "../src/backend/model/index.js";

// The new bare faces sit 15 mm (the covering thickness) out, flush with the neighbours' finished faces.
const rearX = add(face(wallOf(parent, "wall-extension-rear"), "east"), mm(15)); // 12190
const rightY = face(wallOf(parent, "wall-extension-right"), "south"); // 4925 bare
const finishedRightY = sub(rightY, mm(15)); // 4910
const taperY = sub(plotBoundaryY(rearX, gardenOuterX), mm(15)); // 154

describe("the dining extension's massing", () => {
  it("fills the gap with two storeys flush at the parent's rear face", () => {
    for (const [suffix, storey] of [
      ["basement", "storey-basement"],
      ["ground", "storey-ground"],
    ] as const) {
      const rear = wallOf(rev, `wall-dining-rear-${suffix}`);
      expect(face(rear, "east")).toBe(rearX);
      expect(rear.start).toEqual({ x: rearX, y: taperY });
      expect(rear.end).toEqual({ x: rearX, y: rightY });
      const north = wallOf(rev, `wall-dining-north-${suffix}`);
      expect(north.start).toEqual({ x: coreW, y: -15 });
      expect(north.end).toEqual({ x: rearX, y: taperY });
      expect(north.thickness).toBe(mm(350));
      expect(storeyOf(rev, storey).walls.some((w) => w.id === north.id)).toBe(true);
    }
    expect(wallOf(rev, "wall-dining-north-basement").height).toBe(mm(2400));
    expect(wallOf(rev, "wall-dining-north-ground").height).toBe(mm(3350));
    expect(wallOf(rev, "wall-dining-rear-basement").height).toBe(mm(2400));
    expect(wallOf(rev, "wall-dining-rear-ground").height).toBe(mm(3350));
    for (const id of [
      "wall-dining-north-basement",
      "wall-dining-north-ground",
      "wall-dining-rear-basement",
      "wall-dining-rear-ground",
    ])
      expect(wallOf(rev, id).thickness).toBe(mm(350));
    expect(roomOf(rev, "room-patio-room").name).toBe("Patio Room");
    expect(roomOf(rev, "room-dining").name).toBe("Dining Room");
  });

  it("stands the tapered north walls inside the plot, flush with the painted end wall", () => {
    for (const id of ["wall-dining-north-basement", "wall-dining-north-ground"]) {
      const w = wallOf(rev, id);
      // Body south of the start→end line: "right" would stand it 350 proud, outside the plot.
      expect(faceOffsets(w)).toEqual({ left: mm(350), right: 0 });
      const fp = wallSegmentFootprint(w, 0, wallLength(w));
      expect(Math.min(...fp.map((p) => p.y))).toBe(-15); // outer face at the end wall's finished face
      expect(Math.max(...fp.map((p) => p.y))).toBeGreaterThan(mm(450)); // body reaches into the plot
    }
  });

  it("grows the basement slab under both new walls' full footprint", () => {
    const p = slabOf(parent, "slab-basement");
    expect(slabOf(rev, "slab-basement").outline).toEqual([
      p.outline[0]!,
      p.outline[1]!,
      pt(coreW, mm(-15)),
      pt(rearX, taperY),
      pt(rearX, rightY),
      p.outline[3]!,
      p.outline[4]!,
      p.outline[5]!,
    ]);
  });

  it("keeps the rooms' north edge on the tapered wall's inner face, in the clear", () => {
    const w = wallOf(rev, "wall-dining-north-ground");
    const fp = wallSegmentFootprint(w, 0, wallLength(w));
    const a = fp[3]!; // inner face at the start end
    const b = fp[2]!; // inner face at the rear end
    const yAt = (x: number) => a.y + ((x - a.x) * (b.y - a.y)) / (b.x - a.x);
    for (const id of ["room-patio-room", "room-dining"]) {
      const o = roomOf(rev, id).outline;
      for (const [i, x] of [
        [0, coreW],
        [1, sub(rearX, mm(350))],
      ] as const) {
        expect(o[i]!.x).toBe(x);
        expect(o[i]!.y).toBeLessThanOrEqual(yAt(x));
        expect(o[i]!.y).toBeGreaterThanOrEqual(yAt(x) - 1);
      }
    }
  });

  it("keeps the flat roof 100 mm below the first-floor sill, outline matching its floor", () => {
    const plane = storeyOf(rev, "storey-ground").roofs!.find((r) => r.id === "roof-dining")!.planes[0]!;
    const sill = add(storeyOf(rev, "storey-first-floor").elevation, windowOf(rev, "window-bedroom-first").sillHeight);
    // pitch 0: top = underside + thickness
    const top = add(storeyOf(rev, "storey-ground").elevation, add(plane.eavesHeight, plane.thickness));
    expect(top).toBe(sub(sill, mm(100)));
    expect(plane.pitch).toBe(0);
    expect(plane.outline).toEqual(slabOf(rev, "slab-ground-dining").outline);
    expect(slabOf(rev, "slab-ground-dining").thickness).toBe(mm(150));
  });

  it("trims the patio and boundary without moving the gate or losing the steps", () => {
    expect(Math.min(...slabOf(rev, "slab-basement-patio").outline.map((p) => p.x))).toBe(rearX);
    expect(wallOf(rev, "wall-garden-boundary").start).toEqual({ x: rearX, y: plotBoundaryY(rearX, gardenOuterX) });
    expect(wallOf(rev, "wall-patio-retaining-end").start).toEqual({ x: rearX, y: plotBoundaryY(rearX, gardenOuterX) });
    const gateAt = (m: typeof parent) =>
      wallPoint(wallOf(m, "wall-garden-boundary"), doorOf(m, "gate-garden").offsetAlongWall, 0);
    // Offsets are whole mm, so re-placing along the tapered wall leaves < 1 mm of residual.
    const a = gateAt(rev);
    const b = gateAt(parent);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(1);
    const basement = storeyOf(rev, "storey-basement");
    expect(basement.stairs?.some((s) => s.id === "stair-patio-garden")).toBe(true);
    for (const id of ["wall-patio-retaining-steps-south", "wall-patio-retaining-steps-north", "wall-patio-steps-riser"])
      expect(basement.walls.some((w) => w.id === id)).toBe(true);
    expect(() => openingOf(rev, "door-back-basement")).not.toThrow();
  });

  it("adds no second wall at the south junction and passes every check", () => {
    const atJunction = storeyOf(rev, "storey-basement").walls.filter((w) => w.start.y === rightY && w.end.y === rightY);
    expect(atJunction.map((w) => w.id)).toEqual(["wall-extension-right-basement"]);
    expect(checkModel(rev)).toEqual([]);
  });

  it("drains the flat roof without a pipe through the dining room", () => {
    const pipes = storeyOf(rev, "storey-ground").downpipes!;
    const old = pipes.find((d) => d.id === "downpipe-rear")!;
    expect(old.bottom).toBe(mm(3500)); // stops at the flat roof, discharges onto it
    const nw = pipes.find((d) => d.id === "downpipe-dining-rear")!;
    expect(nw.top).toBe(mm(3445));
    expect(nw.bottom).toBe(mm(-2550));
    expect(nw.at.x).toBeGreaterThan(rearX); // outside the room, on the rear face
    const g = storeyOf(rev, "storey-ground").gutters!.find((x) => x.id === "gutter-dining-rear")!;
    expect(g.start.x).toBe(add(rearX, mm(30)));
    expect(sub(g.start.x, divRound(g.width, 2))).toBeLessThan(rearX); // channel lip under the roof edge
    expect(nw.at.x).toBe(g.start.x); // the pipe stands on the gutter's line
    expect(nw.at.y).toBe(mm(600));
    expect(nw.at.y).toBeGreaterThanOrEqual(g.start.y);
    expect(nw.at.y).toBeLessThanOrEqual(g.end.y);
    expect(nw.top).toBe(g.startBase);
    // Clear of the boundary wall's body: inner face + radius + 30, not cast into masonry.
    const bw = wallOf(rev, "wall-garden-boundary");
    const bfp = wallSegmentFootprint(bw, 0, wallLength(bw));
    const ba = bfp[3]!;
    const bb = bfp[2]!;
    const innerAt = ba.y + ((nw.at.x - ba.x) * (bb.y - ba.y)) / (bb.x - ba.x);
    expect(nw.at.y).toBeGreaterThan(innerAt + 25 + 30);
    // The discharge lands on the open patio paving, between its taper and its south edge.
    const patio = slabOf(rev, "slab-basement-patio").outline;
    const n0 = patio[0]!;
    const n1 = patio[1]!;
    const northAt = n0.y + ((nw.at.x - n0.x) * (n1.y - n0.y)) / (n1.x - n0.x);
    expect(nw.at.y).toBeGreaterThan(northAt);
    expect(nw.at.y).toBeLessThan(patio[2]!.y);
  });
});

describe("the dining extension's glazing and doors", () => {
  it("centres 2.8 m glazing with ~800 mm returns on both floors", () => {
    const northInner = sub(
      add(plotBoundaryY(face(wallOf(rev, "wall-dining-rear-ground"), "west"), gardenOuterX), mm(350)),
      mm(15),
    );
    for (const [id, sill, head] of [
      ["window-patio-room-garden", 0, 2100],
      ["window-dining-garden", 450, 2200],
    ] as const) {
      const o = windowOf(rev, id);
      expect(o.width).toBe(mm(2800));
      expect(o.sillHeight).toBe(mm(sill));
      expect(o.height).toBe(mm(head));
      const w = wallOf(rev, o.wallId); // both rear walls run +y, so plan y = start.y + offset
      const y0 = add(w.start.y, o.offsetAlongWall);
      for (const ret of [sub(y0, northInner), sub(finishedRightY, add(y0, mm(2800)))]) {
        expect(ret).toBeGreaterThanOrEqual(mm(750));
        expect(ret).toBeLessThanOrEqual(mm(850));
      }
    }
    expect(rev.components!.windows.some((d) => d.id === "window-type-patio-slider")).toBe(true);
    expect(rev.components!.windows.some((w) => w.id === "window-type-dining-picture")).toBe(true);
  });

  it("leaves every measured opening exactly where the parent put it", () => {
    for (const id of [
      "window-bedroom",
      "door-garden-right-basement",
      "door-garden-left-basement",
      "door-back-basement",
    ])
      expect(openingOf(rev, id)).toEqual(openingOf(parent, id));
    const d = doorOf(rev, "door-bedroom-dining");
    expect(d.width).toBe(mm(768));
    expect(d.height).toBe(mm(2100));
    expect(d.wallId).toBe("wall-rear");
    const wr = wallOf(rev, "wall-rear");
    expect(add(wr.start.y, add(d.offsetAlongWall, divRound(d.width, 2)))).toBe(mm(1500));
  });
});
