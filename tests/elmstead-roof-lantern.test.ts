/**
 * The dining roof's lantern (elm-84): a 1.5 × 3 m lantern centred on the dining flat roof,
 * its slopes glazed almost edge-to-edge with real glass (owner) — roof windows filling each
 * slope save a 50 mm border, on the neighbour's kerb-and-two-planes construction. Pins the
 * kerb's seat on the roof, the centring, the ridge, the glazing's fit and that nothing
 * existing moved.
 */
import { describe, expect, it } from "vitest";
import parent from "../models/elmstead/revisions/stairwell-extension/revisions/dining-extension/index.js";
import rev from "../models/elmstead/revisions/stairwell-extension/revisions/dining-extension/revisions/roof-lantern/index.js";
import { checkModel } from "../src/backend/checks/model.js";
import { add, divRound, mm, pitchFrom, pt, slabOf, storeyOf, sub } from "../src/backend/model/index.js";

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

describe("the lantern's massing", () => {
  it("seats a 300 mm kerb exactly on the flat roof, centred with wide margins", () => {
    const kerb = slabOf(rev, "slab-lantern-kerb");
    expect(kerb.outline).toEqual([pt(x0, y0), pt(x1, y0), pt(x1, y1), pt(x0, y1)]);
    expect(kerb.thickness).toBe(mm(300));
    expect(kerb.elevationOffset).toBe(kerbTop); // top; the slab extends down from it
    expect(sub(kerb.elevationOffset, kerb.thickness)).toBe(roofTop); // bottom = the roof's top
    expect([x0, x1, y0, y1]).toEqual([mm(9858), mm(11358), mm(998), mm(3998)]);
    expect(sub(x0, nw!.x)).toBeGreaterThanOrEqual(mm(800)); // 833
    expect(sub(ne!.x, x1)).toBeGreaterThanOrEqual(mm(800)); // 832
    expect(sub(y0, northAtMid)).toBeGreaterThanOrEqual(mm(900)); // 928 to the tapered edge
    expect(sub(se!.y, y1)).toBeGreaterThanOrEqual(mm(900)); // 927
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

  it("leaves the flat roof and its drainage exactly as the parent built them", () => {
    const roofsOf = (m: typeof parent) => storeyOf(m, "storey-ground").roofs!.find((r) => r.id === "roof-dining");
    expect(roofsOf(rev)).toEqual(roofsOf(parent));
    expect(storeyOf(rev, "storey-ground").downpipes).toEqual(storeyOf(parent, "storey-ground").downpipes);
    expect(storeyOf(rev, "storey-ground").gutters).toEqual(storeyOf(parent, "storey-ground").gutters);
    expect(checkModel(rev)).toEqual([]);
  });
});
