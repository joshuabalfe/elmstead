/**
 * The dining extension (elm-83): a two-storey infill behind the house, between the stairwell
 * extension's compass-north face and the end wall. Pins the massing against the parent's own
 * faces, the flat roof's clearance under the first-floor sill, the trimmed patio and boundary
 * (gate included), and that nothing measured moved.
 */
import { describe, expect, it } from "vitest";
import parent from "../models/elmstead/revisions/stairwell-extension/index.js";
import rev, {
  beforeLantern,
} from "../models/elmstead/revisions/stairwell-extension/revisions/dining-extension/index.js";
import { coreW, plotBoundaryY } from "../models/elmstead/shared.js";
import { gardenOuterX } from "../models/elmstead/garden.js";
import { checkModel } from "../src/backend/checks/model.js";
import { doorDivision } from "../src/shared/geometry/door.js";
import { faceOffsets, wallLength, wallPoint, wallSegmentFootprint } from "../src/shared/geometry/wall.js";
import { windowDivision } from "../src/shared/geometry/window.js";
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
    expect(wallOf(rev, "wall-dining-north-ground").height).toBe(mm(3100));
    expect(wallOf(rev, "wall-dining-rear-basement").height).toBe(mm(2400));
    expect(wallOf(rev, "wall-dining-rear-ground").height).toBe(mm(3100));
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

  it("clads the new walls in the garden boundary's dry stone (owner, 27 Dec 2026)", () => {
    const stone = wallOf(rev, "wall-garden-boundary").material;
    expect(stone).toBe("stone");
    for (const id of [
      "wall-dining-north-basement",
      "wall-dining-north-ground",
      "wall-dining-rear-basement",
      "wall-dining-rear-ground",
    ]) {
      const w = wallOf(rev, id);
      expect(w.material).toBe(stone);
      // A presentation material, not a covering: it adds no thickness, so the flush faces hold.
      expect(w.covering).toBeUndefined();
    }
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
    // From elm-84 the flat roof is a ring of planes around the lantern's lightwell; its outer
    // boundary still matches the floor, and every plane keeps the roof's top, pitch and thickness.
    const ring = storeyOf(rev, "storey-ground").roofs!.find((r) => r.id === "roof-dining")!.planes;
    const plane = ring[0]!;
    const sill = add(storeyOf(rev, "storey-first-floor").elevation, windowOf(rev, "window-bedroom-first").sillHeight);
    // pitch 0: top = underside + thickness
    const top = add(storeyOf(rev, "storey-ground").elevation, add(plane.eavesHeight, plane.thickness));
    expect(top).toBe(sub(sill, mm(100)));
    expect(plane.pitch).toBe(0);
    expect(plane.thickness).toBe(mm(400)); // insulated warm roof (user)
    expect(plane.eavesHeight).toBe(mm(3100)); // underside = wall tops
    // Exact outer corners against the floor, vertex for vertex (review: a bounding box would
    // miss a divergence at a non-extreme vertex, e.g. the 15 mm covering offset on the taper).
    const floor = slabOf(rev, "slab-ground-dining").outline;
    expect([ring[0]!.outline[0], ring[1]!.outline[1], ring[1]!.outline[2], ring[0]!.outline[3]]).toEqual(floor);
    // And the pre-lantern roof, one plane, exactly the floor outline as elm-83 pinned it.
    const pre = storeyOf(beforeLantern, "storey-ground").roofs!.find((r) => r.id === "roof-dining")!.planes;
    expect(pre).toHaveLength(1);
    expect(pre[0]!.outline).toEqual(floor);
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

  it("drains the flat roof to its gutter, with no pipe on the rear face (user)", () => {
    const pipes = storeyOf(rev, "storey-ground").downpipes!;
    const old = pipes.find((d) => d.id === "downpipe-rear")!;
    expect(old.bottom).toBe(mm(3500)); // stops at the flat roof, discharges onto it
    expect(pipes.some((d) => d.id === "downpipe-dining-rear")).toBe(false); // removed (user)
    const g = storeyOf(rev, "storey-ground").gutters!.find((x) => x.id === "gutter-dining-rear")!;
    expect(g.start.x).toBe(add(rearX, mm(30)));
    expect(sub(g.start.x, divRound(g.width, 2))).toBeLessThan(rearX); // channel lip under the roof edge
    expect(g.startBase).toBe(sub(mm(3500), mm(55)));
    expect(g.endBase).toBe(g.startBase); // level, awaiting whichever outlet comes later
  });
});

describe("the dining extension's glazing and doors", () => {
  it("centres 2.8 m glazing with ~800 mm returns on both floors", () => {
    const northInner = sub(
      add(plotBoundaryY(face(wallOf(rev, "wall-dining-rear-ground"), "west"), gardenOuterX), mm(350)),
      mm(15),
    );
    for (const [id, sill, head] of [
      ["door-patio-room-garden", 0, 2100],
      ["window-dining-garden", 700, 2200],
    ] as const) {
      const o = openingOf(rev, id);
      if (o.kind === "roofWindow") throw new Error(`${id} is not a wall opening`);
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
    // The patio set is sliding doors with the owner's 450 mm bottom panel (elm-86): four real
    // leaves, each with a bar each way above the panel — four panes of 265 × 750 in a 50 mm
    // framework (owner, 26 Dec 2026), and no swing on the plan.
    const patio = openingOf(rev, "door-patio-room-garden");
    expect(patio).toMatchObject({ kind: "door", sliding: true });
    const sliderComp = rev.components!.doors.find((d) => d.id === "door-type-patio-slider")!;
    expect(sliderComp.frame).toEqual({ width: mm(60) });
    expect(sliderComp.material).toBe("pvc"); // white in the viewer, not wood brown (owner, 26 Dec)
    expect(sliderComp.glazing).toEqual({
      columns: [1, 1, 1, 1],
      rows: [1, 1],
      rowColumns: [
        [1, 1],
        [1, 1],
      ],
      barWidth: mm(40),
      solidHeight: mm(450),
      railWidth: mm(50),
    });
    const leafDiv = doorDivision({ width: mm(2800), height: mm(2100), sliding: true }, sliderComp);
    // Four leaves of 670 abutting stile to stile (100 mm of it): each its own 450 panel and
    // 2 × 2 panes of 265 × 750 inside the 50 mm framework.
    const panels = leafDiv.members.filter((m) => m.h === mm(450));
    expect(panels.map((p) => p.x)).toEqual([mm(110), mm(780), mm(1450), mm(2120)]);
    for (const p of panels) expect(p).toMatchObject({ z: mm(0), w: mm(570) });
    expect(leafDiv.glazing).toHaveLength(16);
    for (const p of leafDiv.glazing) {
      expect(p.w).toBe(mm(265));
      expect(p.h).toBe(mm(750));
    }
    expect([...leafDiv.members, ...leafDiv.glazing].reduce((a, r) => a + r.w * r.h, 0)).toBe(2680 * 2040);
    const pictureComp = rev.components!.windows.find((w) => w.id === "window-type-dining-picture")!;
    expect(pictureComp.frame).toEqual({ width: mm(60) });
    // A leaded top section of 300 mm squares (owner, elm-85, replacing the 400 mm transom of
    // 22 Dec 2026): rows are ratios bottom to top over the pane space inside frame and bars
    // (2200 − 120 − 80 = 2000), so [1400, 300, 300] makes the top section 300 + 40 + 300 = 640.
    const leaded = Array.from({ length: 8 }, () => 1);
    expect(pictureComp.glazing).toEqual({
      columns: [1, 1, 1, 1],
      rows: [1400, 300, 300],
      barWidth: mm(40),
      rowColumns: [[1, 1, 1, 1], leaded, leaded],
    });
    // Pin the built geometry, not just the ratios: 16 exact 300 × 300 panes in two rows over
    // four 640 × 1400 panes, the first bar's top edge 640 below the glass head, the second 300.
    const div = windowDivision({ width: mm(2800), height: mm(2200) }, pictureComp);
    const glassHead = sub(mm(2200), mm(60));
    expect(div.panes.length).toBe(20); // 4 + 8 + 8
    const topPanes = div.panes.filter((p) => p.z + p.h === glassHead);
    expect(topPanes.length).toBe(8);
    for (const p of topPanes) {
      expect(p.h).toBe(mm(300));
      expect(p.w).toBe(mm(300));
    }
    expect(div.panes.filter((p) => p.z + p.h === sub(glassHead, mm(340))).length).toBe(8);
    expect(div.panes.filter((p) => p.h === mm(1400)).map((p) => p.w)).toEqual([640, 640, 640, 640]);
    const bands = div.bars.filter((b) => b.h === mm(40));
    expect([...new Set(bands.map((b) => b.z + b.h))].sort((a, b) => a - b)).toEqual([
      sub(glassHead, mm(640)),
      sub(glassHead, mm(300)),
    ]);
    expect(bands.length).toBe(12); // 4 segments by the bottom row's columns + 8 by the middle row's
    expect(div.bars.filter((b) => b.h === mm(1400)).length).toBe(3); // the bottom row's verticals
    expect(div.bars.filter((b) => b.h === mm(300) && b.w === mm(40)).length).toBe(14); // the top rows'
    expect([...div.frame, ...div.panes, ...div.bars].reduce((a, r) => a + r.w * r.h, 0)).toBe(2800 * 2200);
    // The dining glazing keeps a 200 mm ring beam under the insulated roof's underside.
    const dining = windowOf(rev, "window-dining-garden");
    expect(add(dining.sillHeight, dining.height)).toBe(sub(wallOf(rev, "wall-dining-rear-ground").height!, mm(200)));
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
