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
import { planStreetLabel, streetExtent, streetLabelCorners } from "../src/shared/render/street.js";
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

  // The tests below take their expected value from the row, so they prove the stages iterate the
  // table. These two pin the rows themselves, apart from the table: which collections measure
  // something in each column, and what each measures on the fixture. Changing a row to `none:`, or
  // its expression, fails here until the list or the snapshot is updated on purpose.
  it("measures in each column the collections it always has", () => {
    const measured = (column: "footprint" | "top" | "bottom") =>
      STOREY_COLLECTIONS.filter((c) => typeof STOREY_EXTENTS[c][column] === "function");
    expect(measured("footprint")).toEqual([
      "walls",
      "slabs",
      "rooms",
      "railings",
      "beams",
      "trusses",
      "gutters",
      "downpipes",
      "chimneys",
      "canopies",
      "surrounds",
      "furnishings",
      "trees",
      "roofs",
    ]);
    expect(measured("top")).toEqual([
      "walls",
      "openings",
      "slabs",
      "stairs",
      "railings",
      "beams",
      "trusses",
      "gutters",
      "downpipes",
      "chimneys",
      "canopies",
      "surrounds",
      "furnishings",
      "trees",
      "dormers",
    ]);
    expect(measured("bottom")).toEqual([
      "slabs",
      "beams",
      "trusses",
      "gutters",
      "downpipes",
      "chimneys",
      "canopies",
      "surrounds",
    ]);
  });

  it("measures the fixture's elements as it always has", () => {
    const m = fixture();
    // Every storey raised 1 m, so a height that leaves out its storey's elevation shows even on the
    // ground storey; furnishings raised off the floor, so a furnishing's top must count its base.
    for (const s of m.storeys) {
      s.elevation = mm(s.elevation + 1000);
      for (const f of s.furnishings ?? []) f.elevationOffset = mm(300);
    }
    const byId = new Map(m.storeys.map((s) => [s.id, s]));
    const r = (n: number) => Math.round(n * 1000) / 1000;
    const measures = Object.fromEntries(
      STOREY_COLLECTIONS.map((c) => {
        const { footprint, top, bottom } = STOREY_EXTENTS[c] as {
          footprint: unknown;
          top: unknown;
          bottom: unknown;
        };
        const on = m.storeys.filter((s) => (s[c] ?? []).length);
        const box =
          typeof footprint === "function"
            ? bounds(on.flatMap((s) => (footprint as (s: Storey) => { x: number; y: number }[])(s)))
            : null;
        const tops =
          typeof top === "function"
            ? on.flatMap((s) => (top as (s: Storey, b: typeof byId) => number[])(s, byId)).map(r)
            : null;
        const bottoms =
          typeof bottom === "function" ? on.flatMap((s) => (bottom as (s: Storey) => number[])(s)).map(r) : null;
        return [c, { box: box && Object.fromEntries(Object.entries(box).map(([k, v]) => [k, r(v)])), tops, bottoms }];
      }),
    );
    expect(measures).toMatchInlineSnapshot(`
      {
        "beams": {
          "bottoms": [
            3200,
          ],
          "box": {
            "maxX": 2400,
            "maxY": 3075,
            "minX": 200,
            "minY": 2925,
          },
          "tops": [
            3400,
          ],
        },
        "canopies": {
          "bottoms": [
            2550,
          ],
          "box": {
            "maxX": 8250,
            "maxY": 2700,
            "minX": 7980,
            "minY": 1200,
          },
          "tops": [
            3200,
          ],
        },
        "chimneys": {
          "bottoms": [
            1000,
          ],
          "box": {
            "maxX": 1200,
            "maxY": 0,
            "minX": 0,
            "minY": -600,
          },
          "tops": [
            6200,
          ],
        },
        "dormers": {
          "bottoms": null,
          "box": null,
          "tops": [
            5791.919,
          ],
        },
        "downpipes": {
          "bottoms": [
            1000,
          ],
          "box": {
            "maxX": 7974,
            "maxY": -26,
            "minX": 7906,
            "minY": -94,
          },
          "tops": [
            3550,
          ],
        },
        "furnishings": {
          "bottoms": null,
          "box": {
            "maxX": 2500,
            "maxY": 4950,
            "minX": 500,
            "minY": 4050,
          },
          "tops": [
            2150,
          ],
        },
        "gutters": {
          "bottoms": [
            3550,
          ],
          "box": {
            "maxX": 8000,
            "maxY": 0,
            "minX": 0,
            "minY": -120,
          },
          "tops": [
            3700,
          ],
        },
        "openings": {
          "bottoms": null,
          "box": null,
          "tops": [
            3100,
            3100,
            3100,
          ],
        },
        "railings": {
          "bottoms": null,
          "box": {
            "maxX": 4400,
            "maxY": 2600,
            "minX": 2600,
            "minY": 2600,
          },
          "tops": [
            1900,
          ],
        },
        "recesses": {
          "bottoms": null,
          "box": null,
          "tops": null,
        },
        "roofs": {
          "bottoms": null,
          "box": {
            "maxX": 8000,
            "maxY": 6000,
            "minX": 0,
            "minY": 0,
          },
          "tops": null,
        },
        "rooms": {
          "bottoms": null,
          "box": {
            "maxX": 7800,
            "maxY": 6000,
            "minX": 200,
            "minY": 0,
          },
          "tops": null,
        },
        "slabs": {
          "bottoms": [
            850,
            3400,
          ],
          "box": {
            "maxX": 8000,
            "maxY": 6000,
            "minX": 0,
            "minY": 0,
          },
          "tops": [
            1000,
            3700,
          ],
        },
        "stairs": {
          "bottoms": null,
          "box": null,
          "tops": [
            3700,
            3700,
          ],
        },
        "surrounds": {
          "bottoms": [
            1000,
          ],
          "box": {
            "maxX": 2150,
            "maxY": 20,
            "minX": 850,
            "minY": -20,
          },
          "tops": [
            3300,
          ],
        },
        "trees": {
          "bottoms": null,
          "box": {
            "maxX": -1250,
            "maxY": 4750,
            "minX": -4750,
            "minY": 1250,
          },
          "tops": [
            6000,
          ],
        },
        "trusses": {
          "bottoms": [
            3451.986,
          ],
          "box": {
            "maxX": 4075,
            "maxY": 6000,
            "minX": 3925,
            "minY": 0,
          },
          "tops": [
            5900,
          ],
        },
        "walls": {
          "bottoms": null,
          "box": {
            "maxX": 8000,
            "maxY": 6000,
            "minX": 0,
            "minY": 0,
          },
          "tops": [
            3400,
            3400,
            3400,
            3400,
            6200,
            6200,
          ],
        },
      }
    `);
  });

  // A canopy's or surround's footprint needs its host wall, so it cannot be measured alone; their
  // framing is tested in tests/canopy.test.ts and tests/surround.test.ts. A dormer's footprint lies within its roof, likewise.
  it.each(STOREY_COLLECTIONS.filter((c) => c !== "dormers" && c !== "canopies" && c !== "surrounds"))(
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

  it.each(modelTargets())("agree on %s, growing only for adjacent street labels", async (path) => {
    const loaded = await loadModel(path);
    if (!loaded.ok) expect.fail(path);
    const { model } = loaded.value;
    const base = buildingPlanExtent(model)!;
    const corners = [
      { x: base.minX, y: base.minY },
      { x: base.maxX, y: base.minY },
      { x: base.maxX, y: base.maxY },
      { x: base.minX, y: base.maxY },
    ];
    const streetBase = streetExtent(model) ?? base;
    const labels = (model.streets ?? []).flatMap((street) => {
      const label = planStreetLabel(street, streetBase, model.site.northAngle ?? 0);
      return label ? streetLabelCorners(label) : [];
    });
    expect(shownPlanExtent(model, all, true)).toEqual(labels.length ? bounds([...corners, ...labels]) : base);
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
