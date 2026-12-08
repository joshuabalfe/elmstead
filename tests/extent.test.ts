/**
 * The shared extent table: every storey collection's footprint, top and underside, which the
 * ground's plan extent, a storey's top and the viewer's camera framing all iterate. Checked over the
 * one-of-every-kind fixture, collection by collection, and against every model: the ground and the
 * camera must agree.
 */
import { describe, expect, it } from "vitest";
import everyKind from "./fixtures/every-kind.js";
import { modelTargets } from "./support/models.js";
import { loadModel } from "../src/backend/cli/load.js";
import { beam, mm, pt } from "../src/backend/model/index.js";
import { shownHeightRange, shownPlanExtent } from "../src/frontend/lib/framing.js";
import { STOREY_EXTENTS } from "../src/shared/geometry/extent.js";
import { buildingPlanExtent, storeyTopMm } from "../src/shared/geometry/ground.js";
import { STOREY_COLLECTIONS, type StoreyCollection } from "../src/shared/schema/kinds.js";
import { BuildingModelSchema, type BuildingModel, type Storey } from "../src/shared/schema/schema.js";

const fixture = (): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(everyKind)));
const all = () => true;

/** The fixture with one storey holding only `collection` (and, for dormers, the roof they sit in). */
function only(collection: StoreyCollection): { model: BuildingModel; storey: Storey } {
  const m = fixture();
  const storey = m.storeys.find((s) => (s[collection] ?? []).length)!;
  for (const other of STOREY_COLLECTIONS)
    if (other !== collection && !(collection === "dormers" && other === "roofs"))
      (storey as Record<string, unknown>)[other] = [];
  return { model: { ...m, storeys: [storey] }, storey };
}

const bounds = (pts: readonly { x: number; y: number }[]) =>
  pts.length
    ? {
        minX: Math.min(...pts.map((p) => p.x)),
        maxX: Math.max(...pts.map((p) => p.x)),
        minY: Math.min(...pts.map((p) => p.y)),
        maxY: Math.max(...pts.map((p) => p.y)),
      }
    : null;

describe("STOREY_EXTENTS, collection by collection", () => {
  it.each(STOREY_COLLECTIONS)("the fixture has %s", (collection) => {
    expect(fixture().storeys.some((s) => (s[collection] ?? []).length)).toBe(true);
  });

  it.each(STOREY_COLLECTIONS.filter((c) => c !== "dormers"))(
    "%s alone: the ground and the camera extent are its footprint's bounds",
    (collection) => {
      const { model, storey } = only(collection);
      const row = STOREY_EXTENTS[collection].footprint;
      const expected = typeof row === "function" ? bounds(row(storey)) : null;
      expect(buildingPlanExtent(model)).toEqual(expected);
      expect(shownPlanExtent(model, all, true)).toEqual(expected);
      if (typeof row === "function") expect(row(storey).length, `${collection} has a footprint`).toBeGreaterThan(0);
    },
  );

  it.each(STOREY_COLLECTIONS)(
    "%s alone: the storey's top is the higher of its floor and its row's tops",
    (collection) => {
      const { storey } = only(collection);
      const byId = new Map(fixture().storeys.map((s) => [s.id, s]));
      const row = STOREY_EXTENTS[collection].top;
      const tops = typeof row === "function" ? row(storey, byId) : [];
      expect(storeyTopMm(storey, byId)).toBe(Math.max(storey.elevation, ...tops));
      if (typeof row === "function") expect(tops.length, `${collection} has a top`).toBeGreaterThan(0);
    },
  );

  it.each(STOREY_COLLECTIONS)(
    "%s alone: the camera's bottom is the lower of its floor and its row's undersides",
    (collection) => {
      const { model, storey } = only(collection);
      const row = STOREY_EXTENTS[collection].bottom;
      const bottoms = typeof row === "function" ? row(storey) : [];
      expect(shownHeightRange(model, all, false)!.bottom).toBe(Math.min(storey.elevation, ...bottoms));
      if (typeof row === "function") expect(bottoms.length, `${collection} has an underside`).toBeGreaterThan(0);
    },
  );

  it("leaves a storey's roofs out of the camera's extent while they are not drawn", () => {
    const { model, storey } = only("roofs");
    expect(shownPlanExtent(model, all, true)).not.toBeNull();
    // With nothing above it and the Roof notch off, the storey's roofs are not drawn.
    expect(shownPlanExtent(model, all, false)).toBeNull();
    expect(buildingPlanExtent(model)).toEqual(shownPlanExtent({ storeys: [storey] }, all, true));
  });
});

describe("the ground and the camera measure alike", () => {
  it("agree on the one-of-every-kind fixture", () => {
    const m = fixture();
    expect(shownPlanExtent(m, all, true)).toEqual(buildingPlanExtent(m));
  });

  it.each(modelTargets())("agree on %s", async (path) => {
    const loaded = await loadModel(path);
    if (!loaded.ok) expect.fail(path);
    const { model } = loaded.value;
    expect(shownPlanExtent(model, all, true)).toEqual(buildingPlanExtent(model));
  });

  it("include a beam's full width at the building's edge", () => {
    const m = fixture();
    const before = buildingPlanExtent(m)!;
    // A 200 mm beam running north along a line 1 m west of everything else.
    const x = before.minX - 1000;
    m.storeys[0]!.beams = [
      ...(m.storeys[0]!.beams ?? []),
      beam("beam-edge", pt(mm(x), mm(before.minY)), pt(mm(x), mm(before.maxY)), {
        startTop: mm(2400),
        endTop: mm(2400),
        width: mm(200),
        depth: mm(200),
      }),
    ];
    expect(buildingPlanExtent(m)!.minX).toBe(x - 100);
    expect(shownPlanExtent(m, all, true)!.minX).toBe(x - 100);
  });
});
