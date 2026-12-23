/**
 * The dining roof's lantern (elm-84): 1.5 m deep, as wide as the dining window and directly
 * above it (owner), its slopes glazed almost edge-to-edge with real glass (owner) — roof windows filling each
 * slope save a 50 mm border — over a TRUE LIGHTWELL (owner): the flat roof cut open over the
 * lantern's whole footprint so the glass looks into the dining room, and NO KERB (owner,
 * after seeing the ground-only view): the slopes rise straight from the roof top, so every
 * lantern part is a roof part and nothing floats when the roofs hide. Pins the hole, the
 * centring, the ridge, the glazing's fit and that no slab, drainage or measured opening moved.
 */
import { describe, expect, it } from "vitest";
import parent from "../models/elmstead/revisions/stairwell-extension/revisions/dining-extension/index.js";
import rev from "../models/elmstead/revisions/stairwell-extension/revisions/dining-extension/revisions/roof-lantern/index.js";
import { checkModel } from "../src/backend/checks/model.js";
import { add, divRound, mm, pitchFrom, pt, storeyOf, sub, wallOf, windowOf } from "../src/backend/model/index.js";
import type { Point } from "../src/shared/schema/schema.js";

// Everything derives from the parent's own flat roof plane, never from hardcoded constants.
const plane = storeyOf(parent, "storey-ground").roofs!.find((r) => r.id === "roof-dining")!.planes[0]!;
const roofTop = add(plane.eavesHeight, plane.thickness); // 3500
const [nw, ne, se] = plane.outline; // (9025,-15), (12190,154), (12190,4925)
const midX = divRound(add(nw!.x, ne!.x), 2); // 10608
const northAtMid = mm(Math.round(nw!.y + ((midX - nw!.x) * (ne!.y - nw!.y)) / (ne!.x - nw!.x))); // 70
// The lantern's length and centre come from the dining window, not the roof's own midpoint.
const win = windowOf(parent, "window-dining-garden");
const winWall = wallOf(parent, win.wallId);
const winY0 = add(winWall.start.y, win.offsetAlongWall);
const centreY = add(winY0, divRound(win.width, 2)); // 2698, the window's centre
const x0 = sub(midX, mm(750)); // 9858
const x1 = add(midX, mm(750)); // 11358
const y0 = sub(centreY, divRound(win.width, 2)); // 1298
const y1 = add(centreY, divRound(win.width, 2)); // 4098
const slopeLen = Math.hypot(750, 273); // ~798, the slope's length on the rake
const taperAt = (x: number) => mm(Math.round(nw!.y + ((x - nw!.x) * (ne!.y - nw!.y)) / (ne!.x - nw!.x)));

const bbox = (o: Point[]) => ({
  x0: Math.min(...o.map((p) => p.x)),
  x1: Math.max(...o.map((p) => p.x)),
  y0: Math.min(...o.map((p) => p.y)),
  y1: Math.max(...o.map((p) => p.y)),
});
const covers = (o: Point[], p: Point) => {
  const b = bbox(o);
  return p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1;
};
const area = (o: Point[]) =>
  Math.abs(
    o.reduce((s, p, i) => {
      const q = o[(i + 1) % o.length]!;
      return s + p.x * q.y - q.x * p.y;
    }, 0),
  ) / 2;

describe("the lantern's massing and lightwell", () => {
  it("adds no slab at all: the lightwell is the full footprint, centred with wide margins", () => {
    // No kerb, no lid (owner): a slab draws with its storey while roofs draw at the Roof
    // notch or with a storey above, so any kerb slab floats when the ground shows alone.
    expect(rev.storeys.map((s) => s.slabs)).toEqual(parent.storeys.map((s) => s.slabs));
    expect([x0, x1, y0, y1]).toEqual([mm(9858), mm(11358), mm(1298), mm(4098)]);
    // Exactly the window's own span in plan: same width, directly above it (owner) — read
    // off the built lantern slopes, not the constants above.
    const slopeYs = storeyOf(rev, "storey-ground")
      .roofs!.find((r) => r.id === "roof-lantern")!
      .planes.flatMap((p) => p.outline.map((q) => q.y));
    expect(Math.min(...slopeYs)).toBe(winY0);
    expect(Math.max(...slopeYs)).toBe(add(winY0, win.width));
    expect(sub(x0, nw!.x)).toBeGreaterThanOrEqual(mm(800)); // 833
    expect(sub(ne!.x, x1)).toBeGreaterThanOrEqual(mm(800)); // 832
    expect(sub(y0, northAtMid)).toBeGreaterThanOrEqual(mm(900)); // 1228 to the tapered edge
    expect(sub(se!.y, y1)).toBeGreaterThanOrEqual(mm(800)); // 827
  });

  it("cuts the flat roof open at the lantern's footprint, keeping its top, pitch and thickness", () => {
    const roofDining = storeyOf(rev, "storey-ground").roofs!.find((r) => r.id === "roof-dining")!;
    expect(roofDining.planes.map((p) => p.id)).toEqual([
      "roof-dining-plane-west",
      "roof-dining-plane-east",
      "roof-dining-plane-north",
      "roof-dining-plane-south",
    ]);
    const outlines = [
      [nw!, pt(x0, taperAt(x0)), pt(x0, se!.y), pt(nw!.x, se!.y)],
      [pt(x1, taperAt(x1)), ne!, se!, pt(x1, se!.y)],
      [pt(x0, taperAt(x0)), pt(x1, taperAt(x1)), pt(x1, y0), pt(x0, y0)],
      [pt(x0, y1), pt(x1, y1), pt(x1, se!.y), pt(x0, se!.y)],
    ];
    roofDining.planes.forEach((p, i) => {
      expect(p.outline).toEqual(outlines[i]);
      expect(p.pitch).toBe(plane.pitch); // still flat
      expect(p.eavesHeight).toBe(plane.eavesHeight);
      expect(p.thickness).toBe(plane.thickness); // still the 400 insulated roof
      expect(covers(p.outline, pt(midX, centreY))).toBe(false); // the hole is open
    });
    // Four planes tile the parent outline minus the hole: no gap, no overlap (bar the
    // whole-mm rounding of the tapered north corners, under 0.5 mm of kink).
    const tiled = roofDining.planes.reduce((s, p) => s + area(p.outline), 0);
    expect(Math.abs(tiled - (area(plane.outline) - (x1 - x0) * (y1 - y0)))).toBeLessThan(1000);
    expect(add(plane.eavesHeight, plane.thickness)).toBe(roofTop);
  });

  it("raises two ~20° planes from the roof top to a ridge at 3773", () => {
    const lantern = storeyOf(rev, "storey-ground").roofs!.find((r) => r.id === "roof-lantern")!;
    expect(lantern.planes.map((p) => p.id)).toEqual(["roof-lantern-west", "roof-lantern-east"]);
    for (const p of lantern.planes) {
      expect(p.pitch).toBe(pitchFrom(mm(273), mm(750)));
      expect(p.eavesHeight).toBe(roofTop); // seats on the roof itself, no kerb
      expect(p.thickness).toBe(mm(60));
    }
    const [west, east] = lantern.planes;
    expect(west!.outline).toEqual([pt(x0, y0), pt(midX, y0), pt(midX, y1), pt(x0, y1)]);
    expect(east!.outline).toEqual([pt(midX, y0), pt(x1, y0), pt(x1, y1), pt(midX, y1)]);
    // The eaves lines pin the rise direction: on the OUTER edges, so the slope rises to the
    // ridge at midX. Without these, eaves on the shared edge would build a valley undetected.
    expect(west!.eaves).toEqual({ start: pt(x0, y1), end: pt(x0, y0) });
    expect(east!.eaves).toEqual({ start: pt(x1, y0), end: pt(x1, y1) });
    const rise = Math.round(750 * Math.tan((west!.pitch * Math.PI) / 180));
    expect(add(roofTop, mm(rise))).toBe(mm(3773));
  });
});

describe("the lantern's real glass (owner)", () => {
  it("glazes each slope save a 50 mm border, four panes with bars", () => {
    const wins = storeyOf(rev, "storey-ground").openings.filter((o) => o.kind === "roofWindow");
    expect(wins.map((w) => w.id)).toEqual(["roof-window-lantern-west", "roof-window-lantern-east"]);
    expect(new Set(wins.map((w) => w.roofPlaneId)).size).toBe(2); // one per slope
    for (const w of wins) {
      expect(w.width).toBe(mm(2700)); // 50 + 2700 + 50 = the 2800 length
      expect(w.height).toBe(mm(690));
      expect(w.offsetAlongEaves).toBe(mm(50));
      expect(w.offsetUpSlope).toBe(mm(50));
      expect(add(w.offsetUpSlope, w.height)).toBeLessThanOrEqual(slopeLen); // 740 ≤ ~798
      expect(w.componentId).toBe("window-type-lantern");
    }
    const comp = rev.components!.windows.find((w) => w.id === "window-type-lantern")!;
    expect(comp.frame).toEqual({ width: mm(60) });
    expect(comp.glazing).toEqual({ columns: [1, 1, 1, 1], rows: [1], barWidth: mm(40) });
  });

  it("leaves the drainage and every measured opening exactly as the parent built them", () => {
    expect(storeyOf(rev, "storey-ground").downpipes).toEqual(storeyOf(parent, "storey-ground").downpipes);
    expect(storeyOf(rev, "storey-ground").gutters).toEqual(storeyOf(parent, "storey-ground").gutters);
    // checkModel runs no constraints and knows no parent, so pin the wall openings here:
    // every door and window on every storey, deep-equal, not one moved or resized.
    const wallOpenings = (m: typeof parent) => m.storeys.map((s) => s.openings.filter((o) => o.kind !== "roofWindow"));
    expect(wallOpenings(rev)).toEqual(wallOpenings(parent));
    expect(checkModel(rev)).toEqual([]);
  });
});
