/**
 * The dormers, one in each slope. A house has one of two kinds:
 *
 * - `box`: Sevenoaks's, a flat-roofed box 6 m wide with a twin window (owner). `rearFlush` (owner) starts the rear one at the
 *   rear of the house, its front face as near the eaves as the roof plane's top surface allows instead of set back 800 mm, with
 *   much smaller windows that stand clear above a flat extension's roof, which is 200 mm higher. It needs a flat split extension.
 * - `gable`: Elmstead's, a 2 m window under a 32 degree gable, centred over the first-floor bay. The rear one can have a
 *   narrower window (`rearWindowWidth`, mm, the cheeks stay), stand `rearTowardsPrevious` mm nearer the house before it (owner),
 *   and have a Velux roof window (`rearRoofWindow`, owner) between it and the next house, moved `towardsNext` mm from the
 *   middle of the gap towards the next house, the high-y side.
 *
 * Each builder returns what it adds to the attic and the window types it uses.
 */
import {
  add,
  deg,
  divRound,
  dormer,
  mm,
  pt,
  roofWindow,
  sub,
  wall,
  windowComponent,
  type Mm,
} from "../../../../src/backend/model/index.js";
import {
  dormerCheekT,
  dormerWidth as gableDormerWidth,
  dormerWindowWidth,
  frontDormerCentreY,
  frontDormerFromEaves,
  rearDormerFromEaves,
} from "../../attic/layout.js";
import {
  dormerWindow as dormerWindowGableType,
  frontDormerWindow as frontDormerWindowType,
  roofWindow as roofWindowType,
} from "../../components/index.js";
import type { Shell } from "./shell.js";

export type DormerOptions =
  | { kind: "box"; rearFlush?: boolean }
  | {
      kind: "gable";
      rearWindowWidth?: number;
      rearTowardsPrevious?: number;
      rearRoofWindow?: { towardsNext?: number };
    };

/** What a dormer feature adds to the attic. */
export interface AtticDormers {
  dormers: Array<ReturnType<typeof dormer>>;
  /** Walls it adds to the attic (the box dormers' dividers). */
  walls: Array<ReturnType<typeof wall>>;
  /** Openings it adds to the attic (a Velux in the rear slope). */
  openings: Array<ReturnType<typeof roofWindow>>;
  windowTypes: Array<ReturnType<typeof windowComponent>>;
}

// ── Sevenoaks's: flat-roofed boxes ─────────────────────────────────────────────────────────────────────────────
/**
 * A flat-roofed box dormer (owner): 6 m wide, centred along the house, whose flat roof's top stands 2.8 m above
 * the attic floor. It is a shed roof at pitch 0, and its depth is where the host roof rises to meet it.
 * Its front wall stands upSlope up the roof; the wall's height is what remains to reach the top.
 */
export function boxDormers(
  s: Shell,
  o: Extract<DormerOptions, { kind: "box" }>,
  /** A flat extension's top above the street storey's floor, which a flush dormer's window stands clear of. */
  flatTop: Mm | undefined,
  slug: string,
): AtticDormers {
  const { n, W, D, frontT, frontEaves, rearEaves, thickness, pitch, dormerUpSlope, flushUpSlope } = s;
  const flushRear = o.rearFlush === true;
  if (flushRear && flatTop === undefined)
    throw new RangeError(
      `${slug}: a flush rear box dormer stands above a flat split extension's roof, so it needs one`,
    );
  const dormerWidth = 6000;
  const dormerTop = 2800;
  const dormerRoofThickness = 150;
  // One dormer, two windows (owner): the window design has two equal panes either side of a 600 mm bar, and a divider wall
  // of that width (below) stands in the bar's place, proud of the front face, so the dividing wall reads from outside.
  const dormerWindowType = windowComponent(`window-type-${n}-dormer`, "Twin dormer window", {
    frame: { width: mm(100) },
    glazing: { columns: [1, 1], rows: [1], barWidth: mm(600) },
  });
  const boxDormer = (
    id: string,
    plane: Shell["frontPlane"],
    planePitch: number,
    eavesHeight: number,
    flush = false,
  ) => {
    const slope = (planePitch * Math.PI) / 180;
    // The host's top surface at the front face, above the attic floor (see dormerHeights in the geometry).
    const upSlope = flush ? flushUpSlope : dormerUpSlope;
    const surface = eavesHeight + upSlope * Math.sin(slope) + thickness * Math.cos(slope);
    const frontHeight = Math.round(dormerTop - dormerRoofThickness - surface);
    return dormer(
      id,
      plane,
      { alongEaves: mm(Math.round((D - dormerWidth) / 2)), upSlope: mm(upSlope) },
      {
        width: mm(dormerWidth),
        depth: mm(Math.round(frontHeight / Math.sin(slope))),
        frontHeight: mm(frontHeight),
        wallThickness: mm(100),
        roofThickness: mm(dormerRoofThickness),
      },
      { kind: "shed", pitch: deg(0) },
      flush
        ? // Smaller windows (owner): two 1.8 m panes either side of the divider, 900 mm high, their sill 300 mm above the extension's flat roof.
          {
            width: mm(4200),
            height: mm(900),
            sillHeight: mm(Math.round(flatTop! - (s.atticFloor - s.streetLevel) - surface + 300)),
            component: dormerWindowType,
          }
        : { width: mm(5400), height: mm(frontHeight - 300), sillHeight: mm(100), component: dormerWindowType },
    );
  };

  /**
   * The dormers' dividing wall: a 600 mm solid panel in the middle of each dormer's front, from the attic floor to the dormer
   * roof, 20 mm proud of the front wall's outer face and 100 mm into it. A dormer has one window, so this is a wall of the attic's.
   */
  const dividerWidth = 600;
  const dividerHeight = dormerTop - dormerRoofThickness;
  const divider = (id: string, faceX: number, towardsRidge: 1 | -1) =>
    wall(
      id,
      pt(mm(Math.round(faceX + towardsRidge * 40)), mm(Math.round(D / 2 - dividerWidth / 2))),
      pt(mm(Math.round(faceX + towardsRidge * 40)), mm(Math.round(D / 2 + dividerWidth / 2))),
      { thickness: mm(120), height: mm(dividerHeight), justification: "centre", name: "Dormer divider" },
    );
  // The front faces' plan x: the host plane's eaves, run up the slope from there to the dormer's front face.
  const frontDormerFaceX = frontT + dormerUpSlope * Math.cos((pitch.front * Math.PI) / 180);
  const rearDormerFaceX = W - (flushRear ? flushUpSlope : dormerUpSlope) * Math.cos((pitch.rear * Math.PI) / 180);

  return {
    dormers: [
      boxDormer(`dormer-${n}-front`, s.frontPlane, pitch.front, frontEaves),
      boxDormer(`dormer-${n}-rear`, s.rearPlane, pitch.rear, rearEaves, flushRear),
    ],
    walls: [
      divider(`wall-${n}-dormer-divider-front`, frontDormerFaceX, 1),
      divider(`wall-${n}-dormer-divider-rear`, rearDormerFaceX, -1),
    ],
    openings: [],
    windowTypes: [dormerWindowType],
  };
}

// ── Elmstead's: gabled ──────────────────────────────────────────────────────────────────────────────────────────
export function gabledDormers(s: Shell, o: Extract<DormerOptions, { kind: "gable" }>): AtticDormers {
  const { n, D, wallT, thickness, pitch } = s;
  /**
   * Elmstead's gabled dormer (../elmstead/attic/dormers.ts): a 2 m window between 100 mm cheeks under a 32 degree gable, its
   * front face in line with the knee wall, 1.2 m high from a 100 mm sill. The depth runs the gable's level eaves back to the
   * host roof. The dormers stand over the first-floor bay, the rear one in line with the front one, as at Elmstead.
   */
  const gabledDormer = (
    id: string,
    plane: Shell["frontPlane"],
    planePitch: number,
    fromEaves: number,
    alongEaves: Mm,
    windowType: typeof frontDormerWindowType,
    windowWidth: Mm = dormerWindowWidth,
  ) => {
    const p = (planePitch * Math.PI) / 180;
    const frontHeight = mm(100 + 1200 + 100);
    return dormer(
      id,
      plane,
      { alongEaves, upSlope: mm(Math.round((fromEaves + thickness * Math.sin(p)) / Math.cos(p))) },
      {
        width: add(windowWidth, mm(2 * dormerCheekT)),
        frontHeight,
        depth: mm(Math.round(frontHeight / Math.sin(p))),
        wallThickness: dormerCheekT,
        roofThickness: mm(150),
      },
      { kind: "gabled", pitch: deg(32) },
      { width: windowWidth, height: mm(1200), sillHeight: mm(100), externalSill: false, component: windowType },
      { name: planePitch === pitch.front ? "Front dormer" : "Rear dormer" },
    );
  };
  const rearWindowWidth = mm(o.rearWindowWidth ?? dormerWindowWidth);
  // Elmstead's centre line over its bay, moved along the front as the bay is.
  const gableCentreY = s.bayY(frontDormerCentreY);
  /** Plan y of the rear dormer's centre line: over the bay's, less the shift towards the previous house. */
  const rearDormerCentreY = sub(gableCentreY, mm(o.rearTowardsPrevious ?? 0));
  /** Plan y of the rear dormer's high-y side. */
  const rearDormerHighY = rearDormerCentreY + (Number(rearWindowWidth) + 2 * Number(dormerCheekT)) / 2;

  return {
    // The front plane's eaves run from the high-y end, the rear's from the low-y end, as at Elmstead.
    dormers: [
      gabledDormer(
        `dormer-${n}-front`,
        s.frontPlane,
        pitch.front,
        frontDormerFromEaves,
        sub(D, add(gableCentreY, divRound(gableDormerWidth, 2))),
        frontDormerWindowType,
      ),
      gabledDormer(
        `dormer-${n}-rear`,
        s.rearPlane,
        pitch.rear,
        rearDormerFromEaves,
        sub(rearDormerCentreY, divRound(add(rearWindowWidth, mm(2 * dormerCheekT)), 2)),
        dormerWindowGableType,
        rearWindowWidth,
      ),
    ],
    walls: [],
    // The roof window: Elmstead's Velux size (780 x 980), centred between the rear dormer's high-y cheek and the party wall's inner face (less any shift towards it), on the
    // rear plane, whose eaves run from the low-y end. Where it stands up the slope is a guess.
    openings: o.rearRoofWindow
      ? [
          roofWindow(
            `roof-window-${n}-rear`,
            s.rearPlane,
            {
              alongEaves: mm(
                Math.round((rearDormerHighY + (D - wallT)) / 2 - 390 + (o.rearRoofWindow.towardsNext ?? 0)),
              ),
              upSlope: mm(1800),
            },
            roofWindowType,
            { width: mm(780), height: mm(980) },
            { name: "Rear roof window" },
          ),
        ]
      : [],
    windowTypes: [frontDormerWindowType, dormerWindowGableType, ...(o.rearRoofWindow ? [roofWindowType] : [])],
  };
}
