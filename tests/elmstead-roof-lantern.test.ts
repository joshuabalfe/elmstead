/**
 * The dining roof's lantern (elm-84): a 1.5 × 3 m lantern centred on the dining flat roof,
 * its slopes glazed almost edge-to-edge with real glass (owner) — roof windows filling each
 * slope save a 50 mm border — over a TRUE LIGHTWELL (owner): a 100 mm kerb ring, not a solid
 * lid, and the flat roof cut open around it so the glass looks into the dining room. Pins
 * the ring's seat, the hole, the centring, the ridge, the glazing's fit and that the
 * drainage and measured openings never moved.
 */
import { describe, expect, it } from "vitest";
import parent from "../models/elmstead/revisions/stairwell-extension/revisions/dining-extension/index.js";
import rev from "../models/elmstead/revisions/stairwell-extension/revisions/dining-extension/revisions/roof-lantern/index.js";
import { checkModel } from "../src/backend/checks/model.js";
import { add, divRound, mm, pitchFrom, pt, slabOf, storeyOf, sub } from "../src/backend/model/index.js";
import type { Point } from "../src/shared/schema/schema.js";

// Everything derives from the parent's own flat roof plane, never from hardcoded constants.
const plane = storeyOf(parent, "storey-ground").roofs!.find((r) => r.id === "roof-dining")!.planes[0]!;
const roofTop = add(plane.eavesHeight, plane.thickness); // 3500
const [nw, ne, se] = plane.outline; // (9025,-15), (12190,154), (12190,4925)
const midX = divRound(add(nw!.x, ne!.x), 2); // 10608
const northAtMid = mm(Math.round(nw!.y + ((midX - nw!.x) * (ne!.y - nw!.y)) / (ne!.x - nw!.x))); // 70
const centreY = divRound(add(northAtMid, se!.y), 2); // 2498
const x0 = sub(midX, mm(750)); // 9858
const x1 = add(midX, mm(750)); // 11358
const y0 = sub(centreY, mm(1500)); // 998
const y1 = add(centreY, mm(1500)); // 3998
const kerbTop = add(roofTop, mm(300)); // 3800
const slopeLen = Math.hypot(750, 273); // ~798, the slope's length on the rake
// The lightwell hole at the kerb ring's inner face (100 mm ring).
const hx0 = add(x0, mm(100)); // 9958
const hx1 = sub(x1, mm(100)); // 11258
const hy0 = add(y0, mm(100)); // 1098
const hy1 = sub(y1, mm(100)); // 3898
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
  it("seats a 300 mm kerb RING on the roof, open in the middle, centred with wide margins", () => {
    const ring = ["west", "east", "north", "south"].map((s) => slabOf(rev, `slab-lantern-kerb-${s}`));
    const outlines = [
      [pt(x0, y0), pt(hx0, y0), pt(hx0, y1), pt(x0, y1)],
      [pt(hx1, y0), pt(x1, y0), pt(x1, y1), pt(hx1, y1)],
      [pt(hx0, y0), pt(hx1, y0), pt(hx1, hy0), pt(hx0, hy0)],
      [pt(hx0, hy1), pt(hx1, hy1), pt(hx1, y1), pt(hx0, y1)],
    ];
    ring.forEach((k, i) => {
      expect(k.outline).toEqual(outlines[i]);
      expect(k.thickness).toBe(mm(300));
      // On the ground storey with the roofs it carries (review: no storey tracks the roofs'
      // two-condition visibility exactly; ground's single desync is the neighbour's quirk).
      expect(k.elevationOffset).toBe(kerbTop); // top; the slab extends down from it
      expect(sub(k.elevationOffset, k.thickness)).toBe(roofTop); // seats on the roof
      expect(storeyOf(rev, "storey-ground").slabs.some((s) => s.id === k.id)).toBe(true);
      expect(covers(k.outline, pt(midX, centreY))).toBe(false); // no lid over the lightwell
    });
    expect(() => slabOf(rev, "slab-lantern-kerb")).toThrow(); // the solid lid is gone
    expect([x0, x1, y0, y1]).toEqual([mm(9858), mm(11358), mm(998), mm(3998)]);
    expect(sub(x0, nw!.x)).toBeGreaterThanOrEqual(mm(800)); // 833
    expect(sub(ne!.x, x1)).toBeGreaterThanOrEqual(mm(800)); // 832
    expect(sub(y0, northAtMid)).toBeGreaterThanOrEqual(mm(900)); // 928 to the tapered edge
    expect(sub(se!.y, y1)).toBeGreaterThanOrEqual(mm(900)); // 927
  });

  it("cuts the flat roof open at the kerb's inner face, keeping its top, pitch and thickness", () => {
    const roofDining = storeyOf(rev, "storey-ground").roofs!.find((r) => r.id === "roof-dining")!;
    expect(roofDining.planes.map((p) => p.id)).toEqual([
      "roof-dining-plane-west",
      "roof-dining-plane-east",
      "roof-dining-plane-north",
      "roof-dining-plane-south",
    ]);
    const outlines = [
      [nw!, pt(hx0, taperAt(hx0)), pt(hx0, se!.y), pt(nw!.x, se!.y)],
      [pt(hx1, taperAt(hx1)), ne!, se!, pt(hx1, se!.y)],
      [pt(hx0, taperAt(hx0)), pt(hx1, taperAt(hx1)), pt(hx1, hy0), pt(hx0, hy0)],
      [pt(hx0, hy1), pt(hx1, hy1), pt(hx1, se!.y), pt(hx0, se!.y)],
    ];
    roofDining.planes.forEach((p, i) => {
      expect(p.outline).toEqual(outlines[i]);
      expect(p.pitch).toBe(plane.pitch); // still flat
      expect(p.eavesHeight).toBe(plane.eavesHeight);
      expect(p.thickness).toBe(plane.thickness); // still the 400 insulated roof
      expect(covers(p.outline, pt(midX, centreY))).toBe(false); // the hole is open
    });
    // Four planes tile the parent outline minus the hole: no gap, no overlap (bar the
    // whole-mm rounding of the tapered north corners, under 0.25 mm of kink).
    const tiled = roofDining.planes.reduce((s, p) => s + area(p.outline), 0);
    expect(Math.abs(tiled - (area(plane.outline) - (hx1 - hx0) * (hy1 - hy0)))).toBeLessThan(1000);
    expect(add(plane.eavesHeight, plane.thickness)).toBe(roofTop);
  });

  it("raises two ~20° planes from the kerb top to a ridge at 4073", () => {
    const lantern = storeyOf(rev, "storey-ground").roofs!.find((r) => r.id === "roof-lantern")!;
    expect(lantern.planes.map((p) => p.id)).toEqual(["roof-lantern-west", "roof-lantern-east"]);
    for (const p of lantern.planes) {
      expect(p.pitch).toBe(pitchFrom(mm(273), mm(750)));
      expect(p.eavesHeight).toBe(kerbTop);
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
    expect(add(kerbTop, mm(rise))).toBe(mm(4073));
  });
});

describe("the lantern's real glass (owner)", () => {
  it("glazes each slope save a 50 mm border, four panes with bars", () => {
    const wins = storeyOf(rev, "storey-ground").openings.filter((o) => o.kind === "roofWindow");
    expect(wins.map((w) => w.id)).toEqual(["roof-window-lantern-west", "roof-window-lantern-east"]);
    expect(new Set(wins.map((w) => w.roofPlaneId)).size).toBe(2); // one per slope
    for (const w of wins) {
      expect(w.width).toBe(mm(2900)); // 50 + 2900 + 50 = the 3000 length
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
