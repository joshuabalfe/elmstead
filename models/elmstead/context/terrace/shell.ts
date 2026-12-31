/**
 * What every house on the terrace shares and the features (extension, dormers, garden) build on: its outline, its levels, the
 * main roof's numbers and planes, and the rear windows' places. Elmstead's, mirrored across the party wall, on a frontage
 * about 1 m narrower (owner, approximate). See ../picton-road-terrace.ts.
 */
import { add, m, mm, pitchFrom, pt, roofPlane, sub, type Mm } from "../../../../src/backend/model/index.js";
import { bayRightY } from "../../first/walls.js";

/** The frontage, plan y, of a house along the street (owner, approximate): 1 m less than Elmstead's 8425 mm. */
export const houseDepth = mm(8425 - 1000);

/** Everything about one house that is fixed before any feature is chosen. `slug` names it in every id. */
export function terraceShell(slug: string) {
  const n = slug;
  // ── Outline and levels (Elmstead's, mirrored) ────────────────────────────────
  const W = mm(9025);
  // About 1 m narrower along the street than Elmstead's 8425 mm (owner, approximate).
  const D = houseDepth;
  /** How far a house stands in from each party wall, and its roof: neighbours show a 10 mm line between them, over the party wall. */
  const verge = mm(5);
  const wallT = mm(350);
  const frontT = mm(450); // the front parapet's inner face, where the front roof slope starts
  const footprint = [pt(mm(0), mm(0)), pt(W, mm(0)), pt(W, D), pt(mm(0), D)];
  // Elmstead's front windows sit 1 m clear of the party wall's inner face here (owner); see the first floor.
  const partyClear = mm(1000);

  const basementFloor = mm(-2550);
  const streetLevel = mm(-600);
  const firstFloor = mm(3100);
  const atticFloor = mm(6000);

  // ── The roof's numbers: Elmstead's ridge, eaves and pitches ──
  const ridgeX = mm(4512);
  const frontEaves = mm(319);
  const rearEaves = mm(200);
  const ridgeHeight = m(3.7);
  const pitch = {
    front: pitchFrom(ridgeHeight - frontEaves, ridgeX - frontT),
    rear: pitchFrom(ridgeHeight - rearEaves, W - ridgeX),
  };
  const thickness = mm(200);
  /** How far up the slope a box dormer's front face stands, set back from the eaves. */
  const dormerUpSlope = 800;
  /** A flush dormer's front stands as near the eaves as its roof plane's top surface allows: the top surface starts 160 mm up the slope. */
  const flushUpSlope = 160;
  const rearSlope = (pitch.rear * Math.PI) / 180;
  /** The rear slope's top surface above the attic floor, `upSlope` up the slope from its eaves. */
  const rearSurface = (upSlope: number) => rearEaves + upSlope * Math.sin(rearSlope) + thickness * Math.cos(rearSlope);

  const frontPlane = roofPlane(
    `roof-${n}-front`,
    [pt(frontT, verge), pt(ridgeX, verge), pt(ridgeX, mm(D - verge)), pt(frontT, mm(D - verge))],
    {
      eaves: { start: pt(frontT, D), end: pt(frontT, mm(0)) },
      eavesHeight: frontEaves,
      pitch: pitch.front,
      thickness,
    },
  );
  const rearPlane = roofPlane(
    `roof-${n}-rear`,
    [pt(ridgeX, verge), pt(W, verge), pt(W, mm(D - verge)), pt(ridgeX, mm(D - verge))],
    {
      eaves: { start: pt(W, mm(0)), end: pt(W, D) },
      eavesHeight: rearEaves,
      pitch: pitch.rear,
      thickness,
    },
  );

  // ── Elmstead's front windows (owner): its canted bay is Elmstead's dining-room bay, shifted along the front ──
  const bayShift = sub(bayRightY, add(wallT, partyClear)); // Elmstead's y of the bay's near edge, less this house's
  const bayY = (y: Mm) => sub(y, bayShift);

  // ── The rear's four windows (owner's photo): two on the ground floor and two above them, the first floor's, each a cross
  // window like the one over the front door. The photo gives their layout, not their sizes: 1.1 x 2 m (owner) with a 450 mm sill,
  // their centres at 27% and 73% of the clear width. The rear wall runs from its south end, so they are measured along from there.
  const rearWindowSize = { width: mm(1100), height: mm(2000), sillHeight: mm(450) };
  const rearWindowAlong = (fraction: number) => mm(Math.round((D - 2 * wallT) * fraction - rearWindowSize.width / 2));

  return {
    n,
    W,
    D,
    wallT,
    frontT,
    footprint,
    partyClear,
    verge,
    basementFloor,
    streetLevel,
    firstFloor,
    atticFloor,
    ridgeX,
    frontEaves,
    rearEaves,
    ridgeHeight,
    pitch,
    thickness,
    dormerUpSlope,
    flushUpSlope,
    rearSurface,
    frontPlane,
    rearPlane,
    bayY,
    rearWindowSize,
    rearWindowAlong,
  };
}

/** Everything a feature is given about the house it is added to. */
export type Shell = ReturnType<typeof terraceShell>;
