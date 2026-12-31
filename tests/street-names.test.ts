/**
 * Street names: shared placement, plan drawing, sheet growth and the viewer framing.
 */
import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import { mm, deg, pt, street } from "../src/backend/model/index.js";
import { planStreetLabel, street3dLabel, streetLabelCorners } from "../src/shared/render/street.js";
import { STREET_LABEL, MARGIN, PX_PER_MM } from "../src/shared/render/style.js";
import { renderFloor, renderPlan, renderPlanAnnotations, renderWallTops } from "../src/shared/render/plan.js";
import { shownPlanExtent } from "../src/frontend/lib/framing.js";
import { BuildingModelSchema } from "../src/shared/schema/schema.js";

const picton = () =>
  street("street-picton-road", "Picton Road", pt(mm(-5700), mm(0)), pt(mm(-5700), mm(45000)), mm(7000));
const extent = { minX: -900, maxX: 28200, minY: 0, maxY: 8425 };
const turn = 0;

/** A point relative to the run: along from its start and across (positive to the left of the run). */
function relative(streetValue: ReturnType<typeof picton>, p: { x: number; y: number }) {
  const dx = streetValue.to.x - streetValue.from.x;
  const dy = streetValue.to.y - streetValue.from.y;
  const L = Math.hypot(dx, dy);
  const ux = dx / L;
  const uy = dy / L;
  const rx = p.x - streetValue.from.x;
  const ry = p.y - streetValue.from.y;
  return { along: rx * ux + ry * uy, across: -rx * uy + ry * ux };
}

function sheetDirection(angle: number, turnDeg: number): { x: number; y: number } {
  const a = (turnDeg * Math.PI) / 180;
  return {
    x: Math.cos(angle) * Math.cos(a) + Math.sin(angle) * Math.sin(a),
    y: Math.sin(angle) * Math.cos(a) - Math.cos(angle) * Math.sin(a),
  };
}

function isUpright(angle: number, turnDeg: number): boolean {
  const d = sheetDirection(angle, turnDeg);
  return d.x > 1e-9 || (Math.abs(d.x) <= 1e-9 && d.y > 0);
}

describe("street placement", () => {
  it("uses the configured share of the carriageway width as the letter height", () => {
    const label = street3dLabel(picton(), extent, turn);
    expect(label.height).toBe(7000 * STREET_LABEL.heightShare);
    expect(label.width).toBeCloseTo("Picton Road".length * STREET_LABEL.charWidth * label.height, 6);
  });

  it("keeps the text upright for either run direction and either turn", () => {
    const s = picton();
    for (const turnDeg of [0, 153, 90, -45]) {
      const forward = street3dLabel(s, extent, turnDeg);
      const reverse = street3dLabel({ ...s, from: s.to, to: s.from }, extent, turnDeg);
      expect(isUpright(forward.angle, turnDeg), `forward ${turnDeg}`).toBe(true);
      expect(isUpright(reverse.angle, turnDeg), `reverse ${turnDeg}`).toBe(true);
      expect(reverse.angle).toBeCloseTo(forward.angle, 9);
    }
  });

  it("reads bottom to top when the run is near vertical", () => {
    const s = street("street-north", "North Street", pt(mm(0), mm(0)), pt(mm(0), mm(20000)), mm(6000));
    const label = street3dLabel(s, { minX: -2000, maxX: 2000, minY: 0, maxY: 8000 }, 0);
    const d = sheetDirection(label.angle, 0);
    expect(Math.abs(d.x)).toBeLessThan(1e-9);
    expect(d.y).toBeGreaterThan(0);
  });

  it("puts a far street on the plan as null and still places it in 3D", () => {
    const far = street("street-culver-park", "Culver Park", pt(mm(53000), mm(0)), pt(mm(53000), mm(8425)), mm(5000));
    expect(planStreetLabel(far, extent, turn)).toBeNull();
    const label = street3dLabel(far, extent, turn);
    expect(label.at.x).toBeGreaterThan(50000);
  });

  it("places the label on the carriageway centreline with the whole text box on the road", () => {
    const s = picton();
    const label = planStreetLabel(s, extent, turn)!;
    // Picton Road's centreline is x = -5700, midway between the kerbs at -2200 and -9200.
    expect(label.at.x).toBeCloseTo(-5700, 6);
    for (const corner of streetLabelCorners(label)) {
      const { across } = relative(s, corner);
      expect(Math.abs(across)).toBeLessThanOrEqual(s.width / 2 + 1e-6);
    }
  });

  it("centres the label at the middle of the run's length", () => {
    const long = street("street-long", "Long Road", pt(mm(-5700), mm(-10000)), pt(mm(-5700), mm(20000)), mm(7000));
    // The run is 30 m long, so its middle is at plan y = 5000 (15000 mm from from).
    const label = street3dLabel(long, extent, turn);
    expect(relative(long, label.at).along).toBeCloseTo(15000, 6);
  });

  it("centres a bent run on its length midpoint and follows the angle of the segment there", () => {
    const bent = street(
      "street-bent",
      "Bent Road",
      pt(mm(0), mm(0)),
      pt(mm(40000), mm(2000)),
      mm(6000),
      pt(mm(10000), mm(0)),
    );
    const label = street3dLabel(bent, extent, 0);
    // Segment 1 is 10000; segment 2 is sqrt(30000^2 + 2000^2), and the middle lies along it at t.
    const seg2 = Math.hypot(30000, 2000);
    const t = ((10000 + seg2) / 2 - 10000) / seg2;
    expect(label.at.x).toBeCloseTo(10000 + t * 30000, 6);
    expect(label.at.y).toBeCloseTo(t * 2000, 6);
    expect(label.angle).toBeCloseTo(Math.atan2(2000, 30000), 6);
  });

  it("shrinks the plan label to fit an available run and skips one below the minimum", () => {
    const short = street("street-short", "Picton Road", pt(mm(-5700), mm(0)), pt(mm(-5700), mm(3000)), mm(7000));
    const label = planStreetLabel(short, { minX: -900, maxX: 5000, minY: 0, maxY: 3000 }, turn)!;
    expect(label.height).toBeLessThan(700);
    expect(label.width).toBeCloseTo(0.9 * 3000, 6);
    const tiny = street("street-tiny", "Picton Road", pt(mm(-5700), mm(0)), pt(mm(-5700), mm(400)), mm(7000));
    expect(planStreetLabel(tiny, { minX: -900, maxX: 5000, minY: 0, maxY: 400 }, turn)).toBeNull();
  });

  it("admits a street by the model-wide extent, not a storey extent that stops short", () => {
    // Near kerb at x = -2200: within 2 m of the model-wide extent (-900), outside 2 m of an extent at 0.
    const s = street("street-edge", "Edge Road", pt(mm(-6000), mm(0)), pt(mm(-6000), mm(5000)), mm(7000));
    expect(planStreetLabel(s, { minX: 0, maxX: 9000, minY: 0, maxY: 8000 }, turn)).toBeNull();
    expect(planStreetLabel(s, { minX: -900, maxX: 9000, minY: 0, maxY: 8000 }, turn)).not.toBeNull();
  });
});

const nearStreet = () =>
  street("street-picton-road", "Picton Road", pt(mm(-4000), mm(0)), pt(mm(-4000), mm(6000)), mm(7000));
const farStreet = () =>
  street("street-culver-park", "Culver Park", pt(mm(33000), mm(0)), pt(mm(33000), mm(6000)), mm(5000));

function withStreets(...streets: ReturnType<typeof nearStreet>[]) {
  const base = JSON.parse(JSON.stringify(cottage));
  return BuildingModelSchema.parse({ ...base, ...(streets.length ? { streets } : {}) });
}
function twoStoreyWithStreets(...streets: ReturnType<typeof nearStreet>[]) {
  const model = withStreets(...streets);
  const ground = model.storeys[0]!;
  model.storeys.push({ ...structuredClone(ground), id: "storey-upper", name: "Upper", elevation: mm(3000) });
  return model;
}
const streetGroup = (svg: string, id: string) =>
  svg.match(
    new RegExp(
      `<g class="street-name" data-id="${id}" transform="translate\\(([-\\d.]+) ([-\\d.]+)\\) rotate\\(([-\\d.]+)\\)">`,
    ),
  );

describe("street names on the plan", () => {
  it("draws an adjacent street's name on every storey", () => {
    const model = twoStoreyWithStreets(nearStreet());
    for (const storey of model.storeys) {
      const svg = renderPlan(model, storey, { ids: false });
      expect(streetGroup(svg, "street-picton-road"), storey.id).not.toBeNull();
      expect(svg).toContain(">Picton Road<");
    }
  });

  it("draws no group for a far street and leaves the sheet unchanged", () => {
    const plain = withStreets();
    const far = withStreets(farStreet());
    const storey = far.storeys[0]!;
    const svg = renderPlan(far, storey, { ids: false });
    expect(svg).not.toContain("street-name");
    expect(svg).toBe(renderPlan(plain, plain.storeys[0]!, { ids: false }));
  });

  it("keeps the whole label inside the sheet, grows the sheet, and leaves the overall dimensions alone", () => {
    const plain = withStreets();
    const near = withStreets(nearStreet());
    const storey = near.storeys[0]!;
    const before = renderPlan(plain, plain.storeys[0]!, { ids: false });
    const svg = renderPlan(near, storey, { ids: false });
    const width = Number(svg.match(/width="(\d+)"/)![1]);
    const height = Number(svg.match(/height="(\d+)"/)![1]);
    const [, x, y] = streetGroup(svg, "street-picton-road")!;
    expect(Number(x)).toBeGreaterThan(MARGIN.left);
    expect(Number(y)).toBeGreaterThan(MARGIN.top);
    expect(Number(x)).toBeLessThan(width - MARGIN.right);
    expect(Number(y)).toBeLessThan(height - MARGIN.bottom);
    const beforeWidth = Number(before.match(/width="(\d+)"/)![1]);
    const beforeHeight = Number(before.match(/height="(\d+)"/)![1]);
    expect(width).toBeGreaterThan(beforeWidth);
    const nearRoad = nearStreet();
    const fitted = (STREET_LABEL.fitShare * 6000) / (11 * STREET_LABEL.charWidth);
    const maxGrowth = (2000 + nearRoad.width / 2 + fitted / 2) * PX_PER_MM;
    expect(width - beforeWidth).toBeLessThanOrEqual(Math.ceil(maxGrowth) + 1);
    expect(height).toBe(beforeHeight);
    // Overall dimensions still read the building extent, not the grown sheet.
    expect(svg).toContain(">8000<");
  });

  it("reads upright in both north and project orientations", () => {
    const base = withStreets(nearStreet());
    const turned = { ...base, site: { ...base.site, northAngle: deg(90) } };
    const storey = base.storeys[0]!;
    const project0 = streetGroup(
      renderPlan(base, storey, { ids: false, orientation: "project" }),
      "street-picton-road",
    )!;
    const project90 = streetGroup(
      renderPlan(turned, turned.storeys[0]!, { ids: false, orientation: "project" }),
      "street-picton-road",
    )!;
    // Project orientation keeps plan +y up, so the sheet angle does not depend on northAngle.
    expect(project90[3]).toBe(project0[3]);
    const north0 = streetGroup(renderPlan(base, storey, { ids: false }), "street-picton-road")!;
    const north90 = streetGroup(renderPlan(turned, turned.storeys[0]!, { ids: false }), "street-picton-road")!;
    expect(north90[3]).not.toBe(north0[3]);
    // A north-running street is turned a quarter turn on the sheet.
    expect(Math.abs(Number(north0[3]))).toBe(90);
  });

  it("stays out of the shared floor, wall-top and annotation overlays", () => {
    const model = withStreets(nearStreet());
    const storey = model.storeys[0]!;
    for (const overlay of [renderFloor(storey), renderWallTops(storey), renderPlanAnnotations(storey)]) {
      expect(overlay.svg).not.toContain("street-name");
      expect(overlay.svg).not.toContain("Picton Road");
    }
  });
});

describe("street names in the 3D frame", () => {
  it("grows the frame to hold an adjacent street's text rectangle", () => {
    const plain = withStreets();
    const model = withStreets(nearStreet());
    // The label is on the centreline at x = -4000, shrunk to a 791.8 mm font: its box reaches x = -4395.9.
    const frame = shownPlanExtent(model, () => true, false)!;
    const base = shownPlanExtent(plain, () => true, false)!;
    expect(frame.minX).toBeCloseTo(-4395.894, 2);
    expect({ ...frame, minX: base.minX }).toEqual(base);
  });

  it("leaves the frame alone when street names are off, for a far street and for no streets", () => {
    const plain = withStreets();
    const near = withStreets(nearStreet());
    const far = withStreets(farStreet());
    expect(shownPlanExtent(near, () => true, false, false)).toEqual(shownPlanExtent(plain, () => true, false));
    expect(shownPlanExtent(far, () => true, false)).toEqual(shownPlanExtent(plain, () => true, false));
  });

  it("admits a street by the model-wide extent even when the shown storey stops short", () => {
    const model = twoStoreyWithStreets();
    model.storeys[0]!.railings = [
      { id: "railing-front", start: pt(mm(-900), mm(0)), end: pt(mm(-900), mm(6000)), height: mm(900) },
    ];
    model.streets = [street("street-edge", "Edge Road", pt(mm(-6000), mm(0)), pt(mm(-6000), mm(6000)), mm(7000))];
    // The ground storey gives the model extent -900 (band -2900); the upper storey alone would end at -2000.
    const upper = model.storeys[1]!;
    const frame = shownPlanExtent(model, (id) => id === upper.id, false)!;
    expect(frame.minX).toBeLessThan(-2000);
  });
});
