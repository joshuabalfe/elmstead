/**
 * The basement's rear patio: paving outside the Garden Room's doors, at basement floor level. It
 * runs from the end wall to the extension's right wall and out from the Garden Room's rear wall.
 * Behind the extension it turns the corner into the strip the garden's wing leaves clear, so the
 * paving wraps the extension's rear corner by 300 mm; the wing reaches the extension's rear wall
 * beyond that strip (see ../garden.ts).
 *
 * The 5 m depth, from the Garden Room's rear wall to the retaining wall, is the owner's
 * measurement (10 December 2026), recorded as `patio-depth` in ../constraints.ts.
 *
 * The surface is paving slabs, drawn in the plan, IFC and viewer's paving colour.
 *
 * Steps climb from the patio to the garden opposite the Garden Room's patio doors: one flight
 * through the garden-side retaining wall, its bottom on the paving at the wall's patio face and
 * its top about 1.5 m into the garden (owner, 10 December 2026; the 1.5 m is approximate, and the
 * riser count is a modelling choice). The retaining wall returns along both sides of the flight, so
 * it wraps the steps' well instead of being cut by an opening.
 */
import {
  add,
  divRound,
  m,
  mm,
  pt,
  slab,
  stair,
  stairFlight,
  sub,
  wall,
  type Slab,
  type Stair,
  type Wall,
} from "../../../src/backend/model/index.js";
import {
  basementFloor,
  coreW,
  extRearX,
  extRightY,
  gardenDepth,
  gardenTop,
  plotBoundaryY,
  streetFloor,
} from "../shared.js";
import { patioDoorPair } from "./openings.js";

/** How deep the patio is, from the Garden Room's rear wall to the retaining wall (owner, 10 December 2026). */
export const patioDepth = m(5);
/** The garden-side retaining walls' thickness; provisional, the extension's brickwork. */
const retainingT = mm(175);
/** How high the retaining walls rise: from the paving to the garden's level. */
const retainingH = sub(gardenTop, basementFloor.elevation);
/** The paving's far edge: the retaining wall's line, its thickness beyond the patio's clear depth. */
export const patioOuterX = add(add(coreW, patioDepth), retainingT);
/**
 * The plot boundary's plan y where the patio ends. The boundary tapers in from the house's rear
 * corner (see ../shared.ts), so the patio's end-wall-side edge runs from (coreW, 0) to here and
 * the garden carries the same line on.
 */
export const patioTaperY = plotBoundaryY(patioOuterX, add(patioOuterX, gardenDepth));

/** How far the garden's wing stops short of the extension's right wall (owner: about 300 mm, modelled). */
export const gardenWingInset = mm(300);
/** The wing's south edge: the line of the patio's strip behind the extension and of the wing's wall. */
export const gardenWingEdgeY = add(extRightY, gardenWingInset);

/**
 * The paving's plan outline: the Garden Room's rear wall out to the paving's far edge, the end wall
 * across to the extension's right wall, and the strip behind the extension's rear wall that the
 * garden's wing leaves clear. The end-wall-side edge follows the tapered plot boundary.
 */
export const patioOutline = [
  pt(coreW, mm(0)),
  pt(patioOuterX, patioTaperY),
  pt(patioOuterX, gardenWingEdgeY),
  pt(extRearX, gardenWingEdgeY),
  pt(extRearX, extRightY),
  pt(coreW, extRightY),
];

export const patio: Slab = slab("slab-basement-patio", patioOutline, {
  thickness: mm(100),
  name: "Rear patio",
  material: "paving",
});

// ── Steps to the garden ─────────────────────────────────────────────────────
/** How far the steps run into the garden from the retaining wall's garden face; about 1.5 m (owner). */
export const gardenStepsReach = m(1.5);
/** The steps' top edge, in the garden. */
export const gardenStepsTopX = add(patioOuterX, gardenStepsReach);
/** The flight's plan edges across it: the patio door pair's width, which the steps face. */
export const gardenStepsSouthY = sub(patioDoorPair.centreY, divRound(patioDoorPair.width, 2));
export const gardenStepsNorthY = add(patioDoorPair.centreY, divRound(patioDoorPair.width, 2));
/** The retaining walls return outside the flight; their outer faces are where the lawn stops. */
export const gardenStepsSouthWallY = sub(gardenStepsSouthY, retainingT);
export const gardenStepsNorthWallY = add(gardenStepsNorthY, retainingT);

// ── Retaining walls ─────────────────────────────────────────────────────────
/** The end-wall-side boundary wall's thickness (owner, 10 December 2026); the patio and garden walls share it. */
export const endWallT = mm(350);
/** How far the boundary wall rises above the ground on its outside (owner, 10 December 2026). */
const endWallRise = m(2.1);
/** The boundary wall's top: 2.1 m above the outside ground. The garden's wall carries the top part. */
export const endWallTop = add(streetFloor.elevation, endWallRise);

/**
 * The retaining walls around the patio, rising from the paving to the ground they hold back: the
 * garden's level on the two sides the garden faces, and, on the end-wall side, a 350 mm boundary
 * wall 2.1 m above the outside ground level (owner, 10 December 2026). Each wall's line is the face
 * away from the patio, so its body stands on the paving inside the patio and the garden or ground
 * meets its back face. The end wall follows the tapered plot boundary, so the garden-side wall
 * starts at the same boundary corner: its body laps the end wall's at the junction rather than
 * leaving the garden edge open. The end wall stops at the garden's level like the other retaining
 * walls, and the garden's boundary wall carries it on above (see ../garden.ts). The garden-side
 * wall is broken by the steps and returns along both sides of the flight, so the wall wraps the
 * steps' well: the flight passes through the gap between its two runs and climbs between the
 * cheek walls.
 */
export const patioRetainingEndWall: Wall = wall(
  "wall-patio-retaining-end",
  pt(coreW, mm(0)),
  pt(patioOuterX, patioTaperY),
  {
    thickness: endWallT,
    height: retainingH,
    justification: "left",
  },
);
/** The garden-side wall's south run: from the plot-boundary corner to the steps' south side. */
export const patioRetainingGardenSouthWall: Wall = wall(
  "wall-patio-retaining-garden-south",
  pt(patioOuterX, patioTaperY),
  pt(patioOuterX, gardenStepsSouthY),
  { thickness: retainingT, height: retainingH, justification: "left" },
);
/** The cheek wall along the steps' south side, its body in the lawn, its top at the garden's level. */
export const patioRetainingStepsSouthWall: Wall = wall(
  "wall-patio-retaining-steps-south",
  pt(patioOuterX, gardenStepsSouthY),
  pt(gardenStepsTopX, gardenStepsSouthY),
  { thickness: retainingT, height: retainingH, justification: "right" },
);
/** The cheek wall along the steps' north side. */
export const patioRetainingStepsNorthWall: Wall = wall(
  "wall-patio-retaining-steps-north",
  pt(patioOuterX, gardenStepsNorthY),
  pt(gardenStepsTopX, gardenStepsNorthY),
  { thickness: retainingT, height: retainingH, justification: "left" },
);
/** The garden-side wall's north run: from the steps' north side to the wing's line. */
export const patioRetainingGardenWall: Wall = wall(
  "wall-patio-retaining-garden",
  pt(patioOuterX, gardenStepsNorthY),
  pt(patioOuterX, gardenWingEdgeY),
  { thickness: retainingT, height: retainingH, justification: "left" },
);
export const patioRetainingWingWall: Wall = wall(
  "wall-patio-retaining-wing",
  pt(extRearX, gardenWingEdgeY),
  pt(sub(patioOuterX, retainingT), gardenWingEdgeY),
  { thickness: retainingT, height: retainingH, justification: "right" },
);

/**
 * The steps' last riser: the flight's top tread stands one riser below the garden, and the lawn's slab is only 100 mm thick,
 * so without a wall under its edge the riser is open below the slab. This fills it: a 100 mm wall across the flight at its
 * top edge, its body under the lawn, from the basement floor up to the lawn slab's underside, so the 170 mm below it and the
 * slab's 100 mm edge make one riser face.
 */
export const gardenStepsRiserWall: Wall = wall(
  "wall-patio-steps-riser",
  pt(gardenStepsTopX, gardenStepsSouthY),
  pt(gardenStepsTopX, gardenStepsNorthY),
  { thickness: mm(100), height: sub(retainingH, mm(100)), justification: "right" },
);

export const patioRetainingWalls: Wall[] = [
  patioRetainingEndWall,
  patioRetainingGardenSouthWall,
  patioRetainingStepsSouthWall,
  patioRetainingStepsNorthWall,
  patioRetainingGardenWall,
  patioRetainingWingWall,
  gardenStepsRiserWall,
];

/**
 * The steps from the patio up to the garden, opposite the Garden Room's patio doors: one straight
 * flight the doors' full width, from the paving at the retaining wall's patio face to about 1.5 m
 * into the garden (owner, 10 December 2026). The bottom riser stands at the wall's patio face, so
 * the flight passes through the wall's gap; its top lands on the garden's level. Five risers share
 * the 1350 mm rise (270 mm each) over the 1675 mm run (418.8 mm goings): the owner's count.
 */
export const gardenSteps: Stair = stair(
  "stair-patio-garden",
  "storey-garden",
  [
    stairFlight(
      "stair-flight-patio-garden",
      pt(sub(patioOuterX, retainingT), patioDoorPair.centreY),
      pt(gardenStepsTopX, patioDoorPair.centreY),
      { width: patioDoorPair.width, risers: 5 },
    ),
  ],
  { name: "Garden steps" },
);
