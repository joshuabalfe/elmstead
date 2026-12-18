/**
 * Roofed test models: the cottage with a gable, a mono-pitch and a flat roof side by side, the same
 * with roof windows in them, and a gable laid exactly over a storey's walls, for comparisons that
 * frame the walls alone.
 */
import cottage from "../../models/examples/example-cottage/index.js";
import {
  deg,
  dormer,
  mm,
  pt,
  roof,
  roofPlane,
  roofWindow,
  windowComponent,
  type Mm,
} from "../../src/backend/model/index.js";
import { BuildingModelSchema, type BuildingModel } from "../../src/shared/schema/schema.js";

const rect = (x0: number, x1: number, y0: number, y1: number) => [
  pt(mm(x0), mm(y0)),
  pt(mm(x1), mm(y0)),
  pt(mm(x1), mm(y1)),
  pt(mm(x0), mm(y1)),
];

/** A cottage with roofs on its ground storey: a gable, a mono-pitch and a flat roof, side by side. */
export const roofedCottage = (): BuildingModel => {
  const base = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
  // These roof models are one-storey test harnesses: drop the cottage's attic (and its roof and
  // dormers) so the extra roofs below are the only ones in the model.
  base.storeys = [base.storeys[0]!];
  // The extent and heights these models frame are the walls' and roofs', not the demo downpipes' or trees'.
  delete base.storeys[0]!.downpipes;
  delete base.storeys[0]!.trees;
  const pitch = deg(35);
  base.storeys[0]!.roofs = [
    roof("roof-gable", [
      roofPlane("roof-gable-front", rect(0, 4000, 0, 6000), {
        eaves: { start: pt(mm(0), mm(6000)), end: pt(mm(0), mm(0)) },
        eavesHeight: mm(2500),
        pitch,
        thickness: mm(200),
      }),
      roofPlane("roof-gable-rear", rect(4000, 8000, 0, 6000), {
        eaves: { start: pt(mm(8000), mm(0)), end: pt(mm(8000), mm(6000)) },
        eavesHeight: mm(2500),
        pitch,
        thickness: mm(200),
      }),
    ]),
    roof("roof-mono", [
      roofPlane("roof-mono-plane", rect(9000, 12000, 0, 3000), {
        eaves: { start: pt(mm(9000), mm(0)), end: pt(mm(12000), mm(0)) },
        eavesHeight: mm(2400),
        pitch: deg(15),
        thickness: mm(150),
      }),
    ]),
    roof("roof-flat", [
      roofPlane("roof-flat-plane", rect(9000, 12000, 4000, 6000), {
        eaves: { start: pt(mm(9000), mm(4000)), end: pt(mm(12000), mm(4000)) },
        eavesHeight: mm(2700),
        pitch: deg(0),
        thickness: mm(200),
      }),
    ]),
  ];
  return base;
};

/**
 * `source` with a dual-pitch gable over storey `storeyId`'s walls: its outline is the walls' plan
 * extent, its ridge across the middle of x, its eaves at the tallest wall's top.
 */
export function withGableOver(source: BuildingModel, storeyId: string): BuildingModel {
  const m = BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
  const storey = m.storeys.find((s) => s.id === storeyId)!;
  const xs = storey.walls.flatMap((w) => [w.start.x, w.end.x]);
  const ys = storey.walls.flatMap((w) => [w.start.y, w.end.y]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const ridge = Math.round((x0 + x1) / 2);
  const eaves = Math.max(...storey.walls.map((w) => w.height ?? 0)) as Mm;
  const common = { eavesHeight: eaves, pitch: deg(35), thickness: mm(200) };
  storey.roofs = [
    roof("roof-over-walls", [
      roofPlane("roof-over-walls-front", rect(x0, ridge, y0, y1), {
        eaves: { start: pt(mm(x0), mm(y1)), end: pt(mm(x0), mm(y0)) },
        ...common,
      }),
      roofPlane("roof-over-walls-rear", rect(ridge, x1, y0, y1), {
        eaves: { start: pt(mm(x1), mm(y0)), end: pt(mm(x1), mm(y1)) },
        ...common,
      }),
    ]),
  ];
  return m;
}

/** The Velux-style design the roof-window cottage uses: a 60 mm frame round one pane. */
export const veluxDesign = windowComponent("window-type-velux", "Roof window", { frame: { width: mm(60) } });

/**
 * `roofedCottage` with roof windows: a 780 × 980 Velux-style window in the gable's rear plane, using
 * a design no wall window shares, and a plain rooflight in the flat roof.
 */
export const roofWindowCottage = (): BuildingModel => {
  const m = roofedCottage();
  const storey = m.storeys[0]!;
  const [gable, , flat] = storey.roofs!;
  m.components!.windows.push(veluxDesign);
  storey.openings.push(
    roofWindow("roof-window-gable", gable!.planes[1]!, { alongEaves: mm(1200), upSlope: mm(1000) }, veluxDesign, {
      width: mm(780),
      height: mm(980),
    }),
    roofWindow("roof-window-flat", flat!.planes[0]!, { alongEaves: mm(1000), upSlope: mm(500) }, undefined, {
      width: mm(600),
      height: mm(900),
    }),
  );
  return m;
};

/** `roofedCottage` with a shed dormer on the gable's rear plane. */
export const dormerCottage = (): BuildingModel => {
  const m = roofedCottage();
  const gable = m.storeys[0]!.roofs![0]!;
  m.storeys[0]!.dormers = [
    dormer(
      "dormer-gable",
      gable.planes[1]!,
      { alongEaves: mm(1200), upSlope: mm(1000) },
      {
        width: mm(1500),
        // The gable eave meets the 45° host roof at the back: depth = frontHeight / sin 45°.
        depth: mm(1980),
        frontHeight: mm(1400),
        wallThickness: mm(100),
        roofThickness: mm(150),
      },
      { kind: "shed", pitch: deg(15) },
      { width: mm(900), height: mm(1000), sillHeight: mm(300) },
    ),
  ];
  return m;
};
