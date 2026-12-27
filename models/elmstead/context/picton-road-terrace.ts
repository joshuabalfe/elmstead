/**
 * A house on Elmstead's terrace, other than Elmstead itself, as a model of its own that Elmstead refers to as grey context
 * (openspec change elm-79-add-context-models). `terraceHouse` builds one; each house is a folder of its own that calls it.
 * See ./sevenoaks (No 2) and ./sutherlands (No 3).
 *
 * INDICATIVE, NOT MEASURED, except that the owner says No 2 is about 1 m narrower along the street
 * than Elmstead (so its frontage is about 7.4 m, not 8.4 m). Nothing else here is a measurement. The plan is
 * Elmstead's core mirrored across the party wall, with that narrower frontage, on Elmstead's own levels,
 * under a roof with Elmstead's ridge, eaves and pitches; the dormers are flat-roofed boxes (owner), 6 m wide with their
 * tops 2.8 m above the attic floor; their places along the slope are a guess. Replace each with a measurement as it is known.
 * The houses further along are taken to be No 2 again (owner: "almost identical"), one frontage on each time.
 *
 * Plan axes are Elmstead's: x is plan east (the street is at x = 0, on the west), y is plan north. The
 * origin is the house's outside south-west corner, which stands on the party wall's outer face with the house before it,
 * so the model that places it puts it one `houseDepth` further along for each house. Its south wall therefore touches
 * the house before it.
 *
 * Levels, as Elmstead's: street 0.6 m below the ground floor, a basement 2.55 m below it, the first floor
 * at 3.1 m and the attic at 6.0 m.
 *
 * The front is Elmstead's, not mirrored (owner): the door is at the far end of the front, away from the
 * party wall, with the same fanlight, the same four steps up to it, the same railings up the steps, and the same
 * railing along the front of the house, which stops 900 mm short of the party wall and has no return
 * there (owner). The basement is
 * reached as Elmstead's is: a 900 mm sunken strip along the front, and six steps with a top landing at the
 * party-wall corner, leaving a 900 mm gap in the railing onto the pavement.
 *
 * `splitExtension` is a rear extension of Elmstead's kind (extension.ts): tall and against the party wall with the next house, in
 * Elmstead's walls and roof, with the rear windows it would cover left out. With `flat` it is a flat-roofed block instead, any depth, its roof at the
 * bottom of the rear box dormer.
 *
 * `basementExtension` is the rear extension at basement level with everything that goes with it: the roof lantern, the
 * bifold glazing and the steps up from the patio to the garden. `patioDepth` is the sunken patio behind the house (or behind
 * its extension), at the basement floor with retaining walls up to the garden; none when 0. Past either, the garden is a plain
 * lawn out to the rear boundary.
 */
import {
  add,
  centredOn,
  chimney,
  defineBuilding,
  div,
  divRound,
  doorway,
  door,
  deg,
  dormer,
  m,
  mm,
  pitchFrom,
  pt,
  railing,
  rectWalls,
  wallLength,
  roof,
  roofPlane,
  roofWindow,
  runFor,
  slab,
  stair,
  stairFlight,
  stairLanding,
  sub,
  wall,
  window,
  type Mm,
  type Storey,
  windowComponent,
} from "../../../src/backend/model/index.js";
import {
  dormerCheekT,
  dormerWidth as gableDormerWidth,
  dormerWindowWidth,
  frontDormerCentreY,
  frontDormerFromEaves,
  rearDormerFromEaves,
} from "../attic/layout.js";
import { endWallT } from "../basement/patio.js";
import { roofAt } from "../extension.js";
import { gardenOuterX } from "../garden.js";
import {
  bayWindow,
  crossBarWindow,
  crossWindow,
  fanlight,
  frontDoor,
  frontWindow,
  dormerWindow as dormerWindowGableType,
  frontDormerWindow as frontDormerWindowType,
  roofWindow as roofWindowType,
} from "../components/index.js";
import { bayFrontLeftY, bayFrontRightY, bayLeftY, bayOutX, bayRightY } from "../first/walls.js";
import { bayRoof } from "../first/roof.js";
import {
  atticHalfLanding,
  mainHalfLanding,
  atticRoofPitch,
  atticRoofThickness,
  gutterOverhang,
  brickT,
  partyT,
  frontRailingEdgeInset,
  frontRailingEndInset,
  frontRailingHeight,
  frontStepGoing,
  frontStepRiser,
  frontStepRisers,
  frontStepWidth,
  gardenTop,
  studT,
} from "../shared.js";

/** The frontage, plan y, of a house along the street (owner, approximate): 1 m less than Elmstead's 8425 mm. */
export const houseDepth = mm(8425 - 1000);

export interface HouseOptions {
  /** Names the house in every id: `wall-<slug>-ground`, `building-elmstead-<slug>`. */
  slug: string;
  /** The house's name, as the plan and the viewer show it. */
  name: string;
  /** Whether the rear extension (with its lantern, bifold glazing and garden steps) is built. */
  basementExtension: boolean;
  /**
   * Its rear extension of Elmstead's kind (owner), or null: the split-level one, `depth` out from the rear wall by `width` along the
   * party wall with the next house (as Elmstead's is against Sevenoaks, where it is 1.4 by 2.5 m), from the basement up to a roof
   * that continues the main rear slope. `flat` (owner) makes it a flat-roofed block instead, with straight walls and a flat roof whose top is
   * where the rear box dormer starts: the host's top surface at the dormer's front face. `sideWindows` (flat only) adds two small tall windows in its side wall facing the house before it. Then it may be any depth, and Elmstead's slope does not limit it.
   * Not `basementExtension`, which is Sevenoaks's, the full-width one at basement level.
   */
  splitExtension: { depth: number; width: number; flat?: boolean; sideWindows?: boolean } | null;
  /** How deep the sunken patio is, from the rear wall or the basement extension's (mm); 0 for none. With a split extension it runs to that extension's rear face, so this must equal its depth. */
  patioDepth: number;
  /** Whether the rear basement wall has a door and a window onto the patio, in line with the windows above (owner). */
  basementRearOpenings: boolean;
  /** Swaps them (owner): the door at the 73% position and the window at the 27% one. Without a split extension only; with one the window is left out. */
  basementDoorAtHighY?: boolean;
  /** A garden shed (owner), `length` along the garden by `width` across it, `clearance` from the rear boundary wall's inner face, moved `towardsPrevious` from the middle of the garden towards the house before it (mm), or null for none. `rotated` turns it 90 degrees (owner): its long side is then across the garden, facing the rear wall, with the ridge across the garden too. */
  shed: { length: number; width: number; clearance: number; towardsPrevious: number; rotated?: boolean } | null;
  /**
   * The dormers: `box` is Sevenoaks's, one flat-roofed box 6 m wide in each slope with a twin window (owner); `gable` is
   * Elmstead's, a 2 m window under a 32 degree gable in each slope, centred over the first-floor bay.
   */
  dormers: "box" | "gable";
  /**
   * Box dormers only (owner): the rear dormer starts at the rear of the house, its front face on the rear wall's line instead of set 800 mm up the slope,
   * with much smaller windows that stand clear above a flat extension's roof, which is 200 mm higher.
   */
  rearDormerFlush?: boolean;
  /** How high the rear boundary wall stands above the garden (owner), in mm; 3500 when omitted. */
  rearWallHeight?: number;
  /** Gabled dormers only: the rear dormer's window width in mm (owner), Elmstead's 2000 when omitted; the dormer's cheeks stay, so the dormer narrows with it, about the same centre line. */
  rearGableWindowWidth?: number;
  /** A Velux roof window on the rear slope (owner), between the rear dormer and the next house (the high-y side). Gabled dormers only: it is placed beside the dormer. */
  rearRoofWindow?: boolean;
  /** Moves that roof window this far (mm) from the middle of the gap towards the next house, the high-y side (owner). */
  rearRoofWindowTowardsNext?: number;
  /** Gabled dormers only: moves the rear dormer this far (mm) towards the house before it, the low-y side (owner), from over the bay's centre line. */
  rearDormerTowardsPrevious?: number;
}

export function terraceHouse(o: HouseOptions) {
  const n = o.slug;
  const ext = o.basementExtension;
  const gable = o.dormers === "gable";
  // ── Outline and levels (Elmstead's, mirrored) ────────────────────────────────
  const W = mm(9025);
  // About 1 m narrower along the street than Elmstead's 8425 mm (owner, approximate).
  const D = houseDepth;
  const wallT = mm(350);
  const frontT = mm(450); // the front parapet's inner face, where the front roof slope starts
  const footprint = [pt(mm(0), mm(0)), pt(W, mm(0)), pt(W, D), pt(mm(0), D)];

  // Elmstead's front windows sit 1 m clear of the party wall's inner face here (owner); see the first floor.
  const partyClear = mm(1000);
  const frontWindowSize = { width: m(2.5), height: sub(m(2.6), mm(500)), sillHeight: mm(500) };
  const bayWindowSize = { height: mm(2100), sillHeight: mm(450) };

  const basementFloor = mm(-2550);
  const streetLevel = mm(-600);
  const firstFloor = mm(3100);
  const atticFloor = mm(6000);

  // The rear extension (owner, indicative): 3.5 m deep, 3 m high overall, a 150 mm flat roof on 2.85 m walls.
  const extensionDepth = mm(3500);
  const extensionRoofT = mm(150);
  const extensionWallHeight = mm(2850);

  const extensionEastWall = wall(
    `wall-${n}-extension-east`,
    pt(add(W, extensionDepth), mm(0)),
    pt(add(W, extensionDepth), D),
    { thickness: wallT, height: extensionWallHeight, justification: "left" },
  );
  const bifoldWindowType = windowComponent(`window-type-${n}-bifold`, "Bifold glazing", {
    frame: { width: mm(60) },
    glazing: { columns: [1, 1, 1, 1], rows: [1], barWidth: mm(40) },
  });

  const basementWalls = rectWalls(`wall-${n}-basement`, pt(mm(0), mm(0)), W, D, { thickness: wallT, height: m(2.4) });
  // The rear wall's door and window (owner), in line with the two windows above (27% and 73% across the clear width, as
  // theirs), opening onto the patio. The rear wall runs from its south end, so each is measured along from there.
  const basementRearAlong = (fraction: number, width: number) => mm(Math.round((D - 2 * wallT) * fraction - width / 2));
  const basementRear: Storey["openings"] = o.basementRearOpenings
    ? [
        door(
          `door-${n}-rear-basement`,
          basementWalls.east,
          basementRearAlong(o.basementDoorAtHighY ? 0.73 : 0.27, 1000),
          { width: mm(1000), height: mm(2100) },
          { opensInto: "west", hingeAt: "south" },
        ),
        // The window at 73% stands where Elmstead's extension does, when there is one.
        ...(o.splitExtension
          ? []
          : [
              window(
                `window-${n}-rear-basement`,
                basementWalls.east,
                basementRearAlong(o.basementDoorAtHighY ? 0.27 : 0.73, 1100),
                crossWindow,
                {
                  width: mm(1100),
                  height: mm(1500),
                  sillHeight: mm(450),
                },
              ),
            ]),
      ]
    : [];
  const basement: Storey = {
    id: `storey-${n}-basement`,
    name: "Basement",
    elevation: basementFloor,
    walls: [
      ...Object.values(basementWalls),
      // The rear extension (owner): the full width of the house, 3.5 m deep and 3 m high with its flat roof. Its walls are
      // outside the house's, so its west side is the house's own rear wall.
      ...(ext
        ? [
            wall(`wall-${n}-extension-south`, pt(W, mm(0)), pt(add(W, extensionDepth), mm(0)), {
              thickness: wallT,
              height: extensionWallHeight,
              justification: "left" as const,
            }),
            extensionEastWall,
            wall(`wall-${n}-extension-north`, pt(add(W, extensionDepth), D), pt(W, D), {
              thickness: wallT,
              height: extensionWallHeight,
              justification: "left" as const,
            }),
          ]
        : []),
    ],
    openings: [
      ...basementRear,
      ...(ext
        ? [
            // The extension's large bifold glass door (owner), represented as a window 5 m wide and 2 m high on its rear wall, at
            // floor level, centred across the house. Four equal panels stand in for the folding leaves.
            window(
              `window-${n}-extension-bifold`,
              extensionEastWall,
              mm(Math.round((D - 5000) / 2)),
              bifoldWindowType,
              {
                width: mm(5000),
                height: mm(2000),
                sillHeight: mm(0),
                externalSill: false,
              },
            ),
          ]
        : []),
    ],
    slabs: [
      // Out to the pavement edge, 900 mm beyond the front wall, as Elmstead's: below the ground, so the ground has
      // a hole over this strip and the basement's front is open to the sky.
      slab(`slab-${n}-basement`, [pt(mm(-900), mm(0)), pt(W, mm(0)), pt(W, D), pt(mm(-900), D)], {
        thickness: mm(150),
        name: "Basement slab",
      }),
    ],
    rooms: [],
  };
  if (ext)
    basement.slabs.push(
      slab(
        `slab-${n}-extension-floor`,
        [pt(W, mm(0)), pt(add(W, extensionDepth), mm(0)), pt(add(W, extensionDepth), D), pt(W, D)],
        { thickness: mm(150), name: "Extension floor" },
      ),
      slab(
        `slab-${n}-extension-roof`,
        [pt(W, mm(0)), pt(add(W, extensionDepth), mm(0)), pt(add(W, extensionDepth), D), pt(W, D)],
        {
          thickness: extensionRoofT,
          elevationOffset: add(extensionWallHeight, extensionRoofT),
          name: "Extension roof",
        },
      ),
    );

  // The roof's numbers, here because a flat extension tops out where the rear box dormer starts.
  const ridgeX = mm(4512);
  const frontEaves = mm(319);
  const rearEaves = mm(200);
  const ridgeHeight = m(3.7);
  const pitch = {
    front: pitchFrom(ridgeHeight - frontEaves, ridgeX - frontT),
    rear: pitchFrom(ridgeHeight - rearEaves, W - ridgeX),
  };
  const thickness = mm(200);
  const dormerUpSlope = 800;
  /** A flush dormer's front stands as near the eaves as its roof plane's top surface allows: the top surface starts 160 mm up the slope. */
  const flushUpSlope = 160;

  // ── Elmstead's own rear extension (owner): the split-level one, 1.4 m deep by 2.5 m wide, against the party wall with the next house ──
  // Elmstead's numbers (extension.ts, shared.ts), moved to this house's frontage: its party wall is at y = D here, not Elmstead's coreD.
  // Its three walls stand from the basement floor to the roof, as Elmstead's do in three storeys (basement, rear hall, half landings); here
  // the part below the street is on the basement and the rest on the street storey, which has the rear hall's level. The roof continues the
  // main rear slope from its eaves line at the rear wall, down to the extension's rear eaves (`roofAt`), as Elmstead's does. The floors,
  // the stair and the opening in the main rear wall are not modelled, only what is seen from outside.
  const split = o.splitExtension;
  const coreW = W;
  const extLength = mm(split?.depth ?? 0);
  const extRearX = add(W, extLength);
  const extRightY_ = sub(D, mm(split?.width ?? 0));
  const splitBelow = sub(streetLevel, basementFloor);
  /** Height above the street storey's floor of the roof's underside at plan x: Elmstead's `roofAt` is above its attic half landing. */
  const flat = split?.flat === true;
  const rearSlope = (pitch.rear * Math.PI) / 180;
  /** A flat extension's top, above the street storey's floor: the attic floor, plus the host roof's top surface at the dormer's front face. */
  const flushRear = o.rearDormerFlush === true;
  const rearSurface = (upSlope: number) => rearEaves + upSlope * Math.sin(rearSlope) + thickness * Math.cos(rearSlope);
  const flatTop = mm(Math.round(atticFloor - streetLevel + rearSurface(dormerUpSlope) + (flushRear ? 200 : 0)));
  const flatRoofT = mm(150);
  const splitTop = (x: Mm) => (flat ? flatTop : add(sub(atticHalfLanding.elevation, streetLevel), roofAt(x)));
  const splitWall = (
    id: string,
    start: ReturnType<typeof pt>,
    end: ReturnType<typeof pt>,
    thickness: Mm,
    rest: object,
  ) => wall(`wall-${n}-split-extension-${id}`, start, end, { thickness, justification: "left", ...rest });
  const splitParty = (id: string, rest: object) => splitWall(id, pt(extRearX, D), pt(coreW, D), partyT, rest);
  const splitRear = (id: string, rest: object) =>
    splitWall(id, pt(extRearX, extRightY_), pt(extRearX, sub(D, partyT)), brickT, rest);
  const splitRight = (id: string, rest: object) =>
    splitWall(id, pt(coreW, extRightY_), pt(extRearX, extRightY_), brickT, rest);
  const splitBelowWalls = [splitParty, splitRear, splitRight].map((make, i) =>
    make(`${["party", "rear", "right"][i]}-basement`, { height: splitBelow }),
  );
  /** Plan y of the middle of the extension's inside, which its rear wall's door and window are centred on. */
  const extMiddleY = divRound(add(add(extRightY_, brickT), sub(D, partyT)), 2);
  // Elmstead's landing window is 2.1 m tall, 450 mm off the landing; where the rear eaves are lower (a deeper extension) it stops 150 mm short of them.
  const landingWindowSill = add(sub(mainHalfLanding.elevation, streetLevel), mm(450));
  const landingWindowHeight = mm(Math.min(2100, splitTop(extRearX) - landingWindowSill - 150));
  const upperWindowSill = add(sub(atticHalfLanding.elevation, streetLevel), mm(450));
  const upperWindowHeight = mm(Math.min(1500, splitTop(extRearX) - upperWindowSill - 150));
  /** A flat extension's two small side windows (owner's photo): tall and narrow, in the wall facing the house before it, near the house's end of it. */
  const sideWindowType = windowComponent(`window-type-${n}-side`, "Small side window", {
    frame: { width: mm(50) },
    glazing: { columns: [1], rows: [1], barWidth: mm(40) },
  });
  const sideWindowSize = { width: mm(450), height: mm(1000) };
  /** Their sills above the street storey's floor: one at about 2.8 m, one at about 5.8 m (centres 3.3 m and 6.3 m). */
  const sideWindowSills = [mm(2800), mm(5800)];
  const splitRearWall = splitRear("rear", { height: sub(splitTop(extRearX), flat ? flatRoofT : mm(0)) });
  const splitWalls = flat
    ? [
        // Flat: straight walls up to the roof slab's underside.
        splitParty("party", { height: sub(flatTop, flatRoofT) }),
        splitRearWall,
        splitRight("right", { height: sub(flatTop, flatRoofT) }),
      ]
    : [
        splitParty("party", {
          profile: [
            { along: mm(0), up: splitTop(extRearX) },
            { along: extLength, up: splitTop(coreW) },
          ],
        }),
        splitRearWall,
        splitRight("right", {
          profile: [
            { along: mm(0), up: splitTop(coreW) },
            { along: extLength, up: splitTop(extRearX) },
          ],
        }),
      ];
  if (split) basement.walls.push(...splitBelowWalls);

  // ── The sunken patio (owner): behind the extension, about 3.5 m deep, the full width, at the basement floor's level ──
  // Retaining walls on the three open sides rise to Elmstead's garden level (owner), 1.35 m up; the ground has a hole over the floor.
  const patioDepth = mm(o.patioDepth);
  // Without an extension the garden starts at the rear wall. Beside a split extension the patio runs to its rear face (owner), so the
  // garden's level joins the extension there (`patioDepth` must say so, which the check above enforces).
  const patioStartX = ext ? add(W, extensionDepth) : W;
  const patioEndX = split ? extRearX : add(patioStartX, patioDepth);
  // Its north side: the party wall's, or the split extension's right wall.
  const patioNorthY = split ? extRightY_ : D;
  const patioWallHeight = sub(gardenTop, basementFloor);
  const patioEastWall = wall(`wall-${n}-patio-east`, pt(patioEndX, mm(0)), pt(patioEndX, patioNorthY), {
    thickness: wallT,
    height: patioWallHeight,
    justification: "left",
  });
  if (o.patioDepth > 0)
    basement.walls.push(
      wall(`wall-${n}-patio-south`, pt(patioStartX, mm(0)), pt(patioEndX, mm(0)), {
        thickness: wallT,
        height: patioWallHeight,
        justification: "left",
      }),
      patioEastWall,
      ...(split
        ? []
        : [
            wall(`wall-${n}-patio-north`, pt(patioEndX, D), pt(patioStartX, D), {
              thickness: wallT,
              height: patioWallHeight,
              justification: "left",
            }),
          ]),
    );
  if (o.patioDepth > 0)
    basement.slabs.push(
      slab(
        `slab-${n}-patio`,
        [pt(patioStartX, mm(0)), pt(patioEndX, mm(0)), pt(patioEndX, patioNorthY), pt(patioStartX, patioNorthY)],
        { thickness: mm(150), name: "Patio floor" },
      ),
    );

  // ── The garden behind the patio (owner): at Elmstead's garden level, out to the line of Elmstead's rear wall ──
  // Lawn, flat, the full width of the house, as a storey of its own (as Elmstead's) so the patio steps have one to climb to.
  // The boundary taper, borders, sheds and paving are Elmstead's own and not copied.
  const gardenStorey: Storey = {
    id: `storey-${n}-garden`,
    name: "Rear garden",
    elevation: gardenTop,
    walls: [],
    openings: [],
    slabs: [],
    rooms: [],
  };

  // ── Steps up from the patio's south end (owner): one straight flight through a gap in the patio's garden-side wall ──
  // Five risers share the 1350 mm rise as Elmstead's, but 1.5 times as wide and twice as deep (owner), so 1.8 m by 3.35 m. The garden's lawn is cut around the flight, and a cheek wall on
  // each side holds the lawn back, its top at the garden's level.
  const stepsWidth = mm(1800);
  const stepsRun = mm(3350);
  // At the patio's south end (owner), the end away from Elmstead: the plan's high-y side, beside that side's wall.
  const stepsNorthY = sub(D, wallT);
  const stepsSouthY = sub(stepsNorthY, stepsWidth);
  const stepsStartX = sub(patioEndX, wallT); // the retaining wall's patio face
  const stepsTopX = add(stepsStartX, stepsRun);
  if (ext)
    basement.openings.push(
      doorway(`gap-${n}-patio-steps`, patioEastWall, stepsSouthY, { width: stepsWidth, height: patioWallHeight }),
    );
  if (ext)
    basement.walls.push(
      wall(`wall-${n}-patio-steps-south`, pt(patioEndX, stepsSouthY), pt(stepsTopX, stepsSouthY), {
        thickness: wallT,
        height: patioWallHeight,
        justification: "right",
      }),
      wall(`wall-${n}-patio-steps-north`, pt(patioEndX, stepsNorthY), pt(stepsTopX, stepsNorthY), {
        thickness: wallT,
        height: patioWallHeight,
        justification: "left",
      }),
    );
  // The last riser: the flight's top tread is one riser below the garden and the lawn slab is thin, so a wall under its edge
  // closes the riser, as Elmstead's does (a 100 mm wall to the slab's underside).
  if (ext)
    basement.walls.push(
      wall(`wall-${n}-patio-steps-riser`, pt(stepsTopX, stepsSouthY), pt(stepsTopX, stepsNorthY), {
        thickness: mm(100),
        height: sub(patioWallHeight, mm(100)),
        justification: "right",
      }),
    );
  if (ext)
    basement.stairs = [
      ...(basement.stairs ?? []),
      stair(
        `stair-${n}-patio-garden`,
        gardenStorey,
        [
          stairFlight(
            `stair-flight-${n}-patio-garden`,
            pt(stepsStartX, div(add(stepsSouthY, stepsNorthY), 2)),
            pt(stepsTopX, div(add(stepsSouthY, stepsNorthY), 2)),
            { width: stepsWidth, risers: 5 },
          ),
        ],
        { name: "Garden steps" },
      ),
    ];
  gardenStorey.slabs.push(
    slab(
      `slab-${n}-garden`,
      [
        pt(patioEndX, mm(0)),
        pt(gardenOuterX, mm(0)),
        pt(gardenOuterX, D),
        pt(patioEndX, D),
        // The lawn is cut around the steps' flight, where there is one.
        ...(ext
          ? [
              pt(patioEndX, stepsNorthY),
              pt(stepsTopX, stepsNorthY),
              pt(stepsTopX, stepsSouthY),
              pt(patioEndX, stepsSouthY),
            ]
          : []),
      ],
      { thickness: mm(100), material: "grass", name: "Rear garden" },
    ),
  );

  // The rear boundary wall (owner): `rearWallHeight` above the garden (3.5 m when omitted), much taller than Elmstead's. It stands on the garden's far
  // edge, its body inside the plot like Elmstead's, and stands on the garden's level.
  gardenStorey.walls.push(
    wall(`wall-${n}-garden-rear-boundary`, pt(gardenOuterX, mm(0)), pt(gardenOuterX, D), {
      thickness: endWallT,
      height: mm(o.rearWallHeight ?? 3500),
      justification: "left",
      name: "Rear boundary wall",
    }),
    // The boundary fence along the garden's compass-south side (owner), the plan's high-y side: Elmstead's party fence, a
    // thin wall 1.8 m high (the model has no fence type), with its face on the boundary and its body inside the plot. It
    // runs from the extension's rear wall (the house's own, with none), along the top of the patio's wall, to the rear boundary wall's inner face.
    wall(`wall-${n}-garden-fence-south`, pt(patioStartX, D), pt(sub(gardenOuterX, endWallT), D), {
      thickness: mm(50),
      height: m(1.8),
      justification: "right",
      name: "Garden fence (south)",
    }),
  );

  // ── A garden shed (owner): `length` along the garden, its `width` end towards the rear boundary wall, `clearance` from it, across the garden ──
  // As Elmstead's sheds: thin 50 mm walls on the lawn under a 50 mm gable roof that overhangs them by 50 mm, with no door
  // modelled. Its height is an estimate.
  if (o.shed) {
    const shedWallT = mm(50);
    const shedHeight = m(2.2);
    const overhang = mm(50);
    const backX = sub(sub(gardenOuterX, endWallT), mm(o.shed.clearance));
    // Rotated, the long side runs across the garden (y) and the short side along it (x); the clearance and the middle stay as they were.
    const rotated = o.shed.rotated === true;
    const spanX = mm(rotated ? o.shed.width : o.shed.length);
    const spanY = mm(rotated ? o.shed.length : o.shed.width);
    const frontX = sub(backX, spanX);
    const y0 = mm(Math.round(D / 2 - spanY / 2 - o.shed.towardsPrevious));
    const y1 = add(y0, spanY);
    // The roof is a shedGable, as Elmstead's large shed's: the long walls stand at the eaves and the two short walls rise to the
    // ridge, which runs the length of the shed along its middle. The rise gives Elmstead's slope (about 17 degrees); provisional.
    const rise = mm(375);
    const halfWidth = mm(o.shed.width / 2);
    const yMid = add(y0, halfWidth);
    const shedGable = [
      { along: mm(0), up: shedHeight },
      { along: halfWidth, up: add(shedHeight, rise) },
      { along: mm(o.shed.width), up: shedHeight },
    ];
    const shedWall = (id: string, from: ReturnType<typeof pt>, to: ReturnType<typeof pt>, profile?: typeof shedGable) =>
      wall(`wall-${n}-garden-shed-${id}`, from, to, {
        thickness: shedWallT,
        ...(profile ? { profile } : { height: shedHeight }),
        justification: "left",
        name: "Garden shed wall",
      });
    const xMid = add(frontX, halfWidth);
    const [rx0, rx1, ry0, ry1] = [sub(frontX, overhang), add(backX, overhang), sub(y0, overhang), add(y1, overhang)];
    const shedPitch = pitchFrom(rise, halfWidth);
    const roofPlanes = rotated
      ? [
          // The ridge runs along y, at the middle of the short side: the slopes fall towards the front and back walls.
          roofPlane(`roof-${n}-garden-shed-front`, [pt(rx0, ry0), pt(xMid, ry0), pt(xMid, ry1), pt(rx0, ry1)], {
            eaves: { start: pt(frontX, y1), end: pt(frontX, y0) },
            eavesHeight: shedHeight,
            pitch: shedPitch,
            thickness: mm(50),
          }),
          roofPlane(`roof-${n}-garden-shed-back`, [pt(xMid, ry0), pt(rx1, ry0), pt(rx1, ry1), pt(xMid, ry1)], {
            eaves: { start: pt(backX, y0), end: pt(backX, y1) },
            eavesHeight: shedHeight,
            pitch: shedPitch,
            thickness: mm(50),
          }),
        ]
      : [
          roofPlane(`roof-${n}-garden-shed-south`, [pt(rx0, ry0), pt(rx1, ry0), pt(rx1, yMid), pt(rx0, yMid)], {
            eaves: { start: pt(frontX, y0), end: pt(backX, y0) },
            eavesHeight: shedHeight,
            pitch: shedPitch,
            thickness: mm(50),
          }),
          roofPlane(`roof-${n}-garden-shed-north`, [pt(rx0, yMid), pt(rx1, yMid), pt(rx1, ry1), pt(rx0, ry1)], {
            eaves: { start: pt(backX, y1), end: pt(frontX, y1) },
            eavesHeight: shedHeight,
            pitch: shedPitch,
            thickness: mm(50),
          }),
        ];
    gardenStorey.walls.push(
      ...(rotated
        ? [
            // The short walls, along x, carry the gables; the long ones, along y, stand at the eaves and run between them.
            shedWall("south", pt(frontX, y0), pt(backX, y0), shedGable),
            shedWall("back", pt(backX, add(y0, shedWallT)), pt(backX, sub(y1, shedWallT))),
            shedWall("north", pt(backX, y1), pt(frontX, y1), shedGable),
            shedWall("front", pt(frontX, sub(y1, shedWallT)), pt(frontX, add(y0, shedWallT))),
          ]
        : [
            shedWall("south", pt(add(frontX, shedWallT), y0), pt(sub(backX, shedWallT), y0)),
            shedWall("back", pt(backX, y0), pt(backX, y1), shedGable),
            shedWall("north", pt(sub(backX, shedWallT), y1), pt(add(frontX, shedWallT), y1)),
            shedWall("front", pt(frontX, y1), pt(frontX, y0), shedGable),
          ]),
    );
    gardenStorey.roofs = [roof(`roof-${n}-garden-shed`, roofPlanes, { name: "Garden shed roof" })];
  }

  // ── The extension's roof lantern (owner): about 2 m (front to back) by 4 m, centred on the roof ──────────
  // A 300 mm solid kerb carries two glazed slopes meeting at a ridge along the long axis. There is no lantern element, so
  // this is the kerb slab, two roof planes and a roof window in each; the roof slab under it is not cut away.
  const lanternX = add(W, mm(750));
  const lanternHalfDepth = mm(1000);
  const lanternY0 = mm(1713);
  const lanternY1 = mm(5713);
  const lanternKerb = mm(300);
  const lanternRoofTop = add(extensionWallHeight, extensionRoofT);
  const lanternPitch = pitchFrom(mm(364), mm(1000)); // about 20 degrees
  const lanternMidX = add(lanternX, lanternHalfDepth);
  const lanternEndX = add(lanternMidX, lanternHalfDepth);
  const lanternEaves = add(lanternRoofTop, lanternKerb);
  const lanternWest = roofPlane(
    `roof-${n}-lantern-west`,
    [pt(lanternX, lanternY0), pt(lanternMidX, lanternY0), pt(lanternMidX, lanternY1), pt(lanternX, lanternY1)],
    {
      eaves: { start: pt(lanternX, lanternY1), end: pt(lanternX, lanternY0) },
      eavesHeight: lanternEaves,
      pitch: lanternPitch,
      thickness: mm(60),
    },
  );
  const lanternEast = roofPlane(
    `roof-${n}-lantern-east`,
    [pt(lanternMidX, lanternY0), pt(lanternEndX, lanternY0), pt(lanternEndX, lanternY1), pt(lanternMidX, lanternY1)],
    {
      eaves: { start: pt(lanternEndX, lanternY0), end: pt(lanternEndX, lanternY1) },
      eavesHeight: lanternEaves,
      pitch: lanternPitch,
      thickness: mm(60),
    },
  );
  if (ext)
    basement.slabs.push(
      slab(
        `slab-${n}-lantern-kerb`,
        [pt(lanternX, lanternY0), pt(lanternEndX, lanternY0), pt(lanternEndX, lanternY1), pt(lanternX, lanternY1)],
        { thickness: lanternKerb, elevationOffset: add(lanternRoofTop, lanternKerb), name: "Lantern kerb" },
      ),
    );
  if (ext) basement.roofs = [roof(`roof-${n}-lantern`, [lanternWest, lanternEast], { name: "Roof lantern" })];
  if (ext)
    basement.openings.push(
      roofWindow(
        `roof-window-${n}-lantern-west`,
        lanternWest,
        { alongEaves: mm(200), upSlope: mm(100) },
        roofWindowType,
        {
          width: mm(3600),
          height: mm(800),
        },
      ),
      roofWindow(
        `roof-window-${n}-lantern-east`,
        lanternEast,
        { alongEaves: mm(200), upSlope: mm(100) },
        roofWindowType,
        {
          width: mm(3600),
          height: mm(800),
        },
      ),
    );

  // ── The front: door, fanlight, steps and railings, Elmstead's, at the far end of the front ──
  const groundWalls = rectWalls(`wall-${n}-ground`, pt(mm(0), mm(0)), W, D, { thickness: wallT, height: m(2.9) });
  const doorWidth = mm(1000);
  const doorOffset = mm(150); // from the far end of the front wall, as Elmstead's is from its party-wall end
  const doorHeight = m(2.1);
  const doorFrame = mm(50);
  /** The front wall runs from its far (north) end, so the door is measured along from there. */
  const doorAlong = doorOffset;
  /** Plan y of the door's centre: down from the far wall's outer face, past its thickness, the offset and half the door. */
  const doorY = mm(D - wallT - doorOffset - doorWidth / 2);
  const frontHead = m(2.6);
  const fanlightSill = mm(doorHeight + 100);

  // The rear's four windows (owner's photo): two on the ground floor and two above them, the first floor's, each a cross
  // window like the one over the front door. The photo gives their layout, not their sizes: 1.1 x 2 m (owner) with a 450 mm sill,
  // their centres at 27% and 73% of the clear width. The rear wall runs from its south end, so they are measured along from there.
  const rearWindowSize = { width: mm(1100), height: mm(2000), sillHeight: mm(450) };
  const rearWindowAlong = (fraction: number) => mm(Math.round((D - 2 * wallT) * fraction - rearWindowSize.width / 2));
  // A split extension must stand in front of exactly the second rear window (the one it leaves out), and not the first, which the
  // basement's door lines up with too; and it has its own patio and no basement extension beside it.
  if (split) {
    const [first, second] = [0.27, 0.73].map((f) => Number(rearWindowAlong(f)));
    const sideY = D - split.width;
    if (sideY <= first! + rearWindowSize.width || sideY > second! + rearWindowSize.width / 2)
      throw new RangeError(
        `${o.slug}: a split extension ${split.width} mm wide must cover the middle of the second rear window (from y ${second}) and stop short of the first (to y ${first! + rearWindowSize.width})`,
      );
    if (ext) throw new RangeError(`${o.slug}: a house has a basement extension or a split one, not both`);
    if (o.patioDepth !== split.depth)
      throw new RangeError(
        `${o.slug}: with a split extension the patio runs to its rear face, so patioDepth must be its depth, ${split.depth} mm`,
      );
  }
  const rearWindows = (idPrefix: string, rearWall: ReturnType<typeof wall>, lift = mm(0)) =>
    [0.27, 0.73]
      // Elmstead's extension covers the second, when there is one.
      .filter((_, i) => !(o.splitExtension && i === 1))
      .map((fraction) =>
        window(`${idPrefix}-${fraction === 0.27 ? 1 : 2}`, rearWall, rearWindowAlong(fraction), crossWindow, {
          ...rearWindowSize,
          sillHeight: add(rearWindowSize.sillHeight, lift),
        }),
      );

  const ground: Storey = {
    id: `storey-${n}-ground`,
    name: "Ground floor",
    elevation: mm(0),
    walls: Object.values(groundWalls),
    openings: [
      // The ground floor's pair stand 200 mm higher (owner), clear of the extension roof they back onto; with no extension they stand as the first floor's.
      ...rearWindows(`window-${n}-rear-ground`, groundWalls.east, ext ? mm(200) : mm(0)),
      door(
        `door-${n}-front`,
        groundWalls.west,
        doorAlong,
        frontDoor,
        { width: doorWidth, height: doorHeight },
        {
          opensInto: "east",
          hingeAt: "north",
        },
      ),
      // Elmstead's large front-room window: 2.5 m wide, 500 mm sill, its near edge 1 m from the party wall. The wall runs from
      // the far end, so it is measured along from there.
      window(
        `window-${n}-living`,
        groundWalls.west,
        sub(sub(D, wallT), add(add(wallT, partyClear), frontWindowSize.width)),
        frontWindow,
        frontWindowSize,
        { face: "east", angle: deg(45) },
      ),
      window(`window-${n}-fanlight`, groundWalls.west, mm(doorAlong + doorFrame), fanlight, {
        width: mm(doorWidth - 2 * doorFrame),
        height: mm(frontHead - fanlightSill),
        sillHeight: fanlightSill,
        externalSill: false,
      }),
    ],
    slabs: [slab(`slab-${n}-ground`, footprint, { thickness: mm(150) })],
    rooms: [],
  };

  // Four risers from the street to the threshold, as Elmstead's, climbing towards the front wall.
  const stepOut = mm(frontStepGoing * (frontStepRisers - 1));
  const railY = mm(frontStepWidth / 2 - frontRailingEdgeInset);
  const railBottomX = mm(-stepOut + frontRailingEndInset);
  const railTopBase = mm(frontStepRiser * frontStepRisers);
  const frontGap = mm(900); // the facade railing stands this far clear of the front wall
  const cornerGap = mm(900);

  const stepRailing = (id: string, y: number) =>
    railing(id, pt(railBottomX, mm(y)), pt(mm(0), mm(y)), {
      height: frontRailingHeight,
      startBase: frontStepRiser,
      endBase: railTopBase,
    });

  /** Street level: the steps, the railings beside them, and the railing along the front of the house. */
  const street: Storey = {
    id: `storey-${n}-street`,
    name: "Street level",
    elevation: streetLevel,
    walls: split ? splitWalls : [],
    // Its rear wall's two openings: a door (owner), where Elmstead has the rear-hall window, and Elmstead's main half landing window above it, both centred.
    openings: o.splitExtension
      ? [
          window(
            `window-${n}-split-extension-landing`,
            splitRearWall,
            centredOn(splitRearWall, extMiddleY, m(1.2)),
            crossBarWindow,
            { width: m(1.2), height: landingWindowHeight, sillHeight: landingWindowSill },
          ),
          // A flat extension's extra window (owner) on its rear wall, above the landing window: at the attic half landing's level, as Elmstead's
          // attic half landing's would be, centred like the others.
          ...(flat
            ? [
                window(
                  `window-${n}-split-extension-upper`,
                  splitRearWall,
                  centredOn(splitRearWall, extMiddleY, m(1.2)),
                  crossBarWindow,
                  { width: m(1.2), height: upperWindowHeight, sillHeight: upperWindowSill },
                ),
              ]
            : []),
          ...(flat && split?.sideWindows
            ? sideWindowSills.map((sill, i) =>
                window(`window-${n}-split-extension-side-${i + 1}`, splitWalls[2]!, mm(800), sideWindowType, {
                  ...sideWindowSize,
                  sillHeight: sill,
                }),
              )
            : []),
          // Where Elmstead's rear-hall window is, a door (owner) instead, centred on the wall, opening into the extension.
          door(
            `door-${n}-split-extension-rear`,
            splitRearWall,
            centredOn(splitRearWall, extMiddleY, mm(1000)),
            { width: mm(1000), height: mm(2100) },
            { opensInto: "west", hingeAt: "south" },
          ),
        ]
      : [],
    // The extension's roof: one plane from its rear eaves up to the main rear slope's eaves line, out past the eaves by the gutter overhang.
    ...(o.splitExtension && !flat
      ? {
          roofs: [
            roof(
              `roof-${n}-split-extension`,
              [
                roofPlane(
                  `roof-${n}-split-extension-plane`,
                  [
                    pt(coreW, extRightY_),
                    pt(add(extRearX, gutterOverhang), extRightY_),
                    pt(add(extRearX, gutterOverhang), D),
                    pt(coreW, D),
                  ],
                  {
                    eaves: { start: pt(extRearX, extRightY_), end: pt(extRearX, D) },
                    eavesHeight: splitTop(extRearX),
                    pitch: atticRoofPitch.rear,
                    thickness: atticRoofThickness,
                  },
                ),
              ],
              { name: "Extension roof" },
            ),
          ],
        }
      : {}),
    // A flat extension's roof is a slab on top of its walls, as Sevenoaks's extension's.
    slabs: flat
      ? [
          slab(
            `slab-${n}-split-extension-roof`,
            [pt(coreW, extRightY_), pt(extRearX, extRightY_), pt(extRearX, D), pt(coreW, D)],
            { thickness: flatRoofT, elevationOffset: flatTop, name: "Extension roof" },
          ),
        ]
      : [],
    rooms: [],
    stairs: [
      stair(`stair-${n}-front`, ground, [
        stairFlight(`stair-flight-${n}-front`, pt(mm(-stepOut), doorY), pt(mm(0), doorY), {
          width: frontStepWidth,
          risers: frontStepRisers,
        }),
      ]),
    ],
    railings: [
      stepRailing(`railing-${n}-front-far`, doorY + railY),
      stepRailing(`railing-${n}-front-party`, doorY - railY),
      // Along the front from the party-side step railing towards the party-wall corner, stopping short of it.
      railing(`railing-${n}-facade`, pt(mm(-frontGap), mm(doorY - railY)), pt(mm(-frontGap), cornerGap), {
        height: frontRailingHeight,
      }),
    ],
  };

  // ── Elmstead's front windows (owner): its canted bay and its large front-room window, exactly, the near edge of each
  // 1 m from the party wall's inner face. The bay is Elmstead's dining-room bay, shifted along the front; it is symmetrical, so
  // it needs no mirroring. The first floor's front wall is split around it, as Elmstead's is.
  const bayShift = sub(bayRightY, add(wallT, partyClear)); // Elmstead's y of the bay's near edge, less this house's
  const bayY = (y: Mm) => sub(y, bayShift);
  const firstWalls = rectWalls(`wall-${n}-first`, pt(mm(0), mm(0)), W, D, { thickness: wallT, height: m(2.7) });
  const firstWallH = m(2.7);
  const bayH = sub(firstWallH, mm(150));
  const bayNear = bayY(bayRightY);
  const bayFar = bayY(bayLeftY);
  const bayWalls = [
    wall(`wall-${n}-bay-left-first`, pt(mm(0), bayFar), pt(bayOutX, bayY(bayFrontLeftY)), {
      thickness: studT,
      height: bayH,
      justification: "centre",
    }),
    wall(`wall-${n}-bay-front-first`, pt(bayOutX, bayY(bayFrontLeftY)), pt(bayOutX, bayY(bayFrontRightY)), {
      thickness: studT,
      height: bayH,
      justification: "centre",
    }),
    wall(`wall-${n}-bay-right-first`, pt(bayOutX, bayY(bayFrontRightY)), pt(mm(0), bayNear), {
      thickness: studT,
      height: bayH,
      justification: "centre",
    }),
  ];
  const bayRoofShifted = roof(
    `roof-${n}-bay`,
    bayRoof.planes.map((pl) => ({
      ...pl,
      id: pl.id.replace("roof-bay", `roof-${n}-bay`),
      outline: pl.outline.map((q) => pt(q.x, bayY(q.y))),
      eaves: { start: pt(pl.eaves.start.x, bayY(pl.eaves.start.y)), end: pt(pl.eaves.end.x, bayY(pl.eaves.end.y)) },
    })),
    { name: "Bay roof" },
  );
  const firstFrontFar = wall(`wall-${n}-first-west-far`, pt(mm(0), sub(D, wallT)), pt(mm(0), bayFar), {
    thickness: wallT,
    height: firstWallH,
    justification: "left",
  });
  const first: Storey = {
    id: `storey-${n}-first`,
    name: "First floor",
    elevation: firstFloor,
    walls: [
      firstWalls.south,
      firstWalls.east,
      firstWalls.north,
      firstFrontFar,
      wall(`wall-${n}-first-west-near`, pt(mm(0), bayNear), pt(mm(0), wallT), {
        thickness: wallT,
        height: firstWallH,
        justification: "left",
      }),
      ...bayWalls,
    ],
    openings: [
      ...rearWindows(`window-${n}-rear-first`, firstWalls.east),
      // Elmstead's kitchen window (owner): 1.21 x 2.1 m with a 450 mm sill, centred over the front door and so close to the
      // far corner. The front wall here runs from that corner, so it is measured along from there.
      window(
        `window-${n}-front-first`,
        firstFrontFar,
        add(doorOffset, divRound(sub(doorWidth, mm(1210)), 2)),
        crossWindow,
        { width: mm(1210), height: mm(2100), sillHeight: mm(450) },
      ),
      window(`window-${n}-bay-front-first`, bayWalls[1]!, mm(0), bayWindow, {
        width: wallLength(bayWalls[1]!),
        ...bayWindowSize,
      }),
      window(`window-${n}-bay-left-first`, bayWalls[0]!, mm(0), crossBarWindow, {
        ...bayWindowSize,
        width: wallLength(bayWalls[0]!),
      }),
      window(`window-${n}-bay-right-first`, bayWalls[2]!, mm(0), crossBarWindow, {
        ...bayWindowSize,
        width: wallLength(bayWalls[2]!),
      }),
    ],
    roofs: [bayRoofShifted],
    slabs: [slab(`slab-${n}-first`, footprint, { thickness: mm(200) })],
    rooms: [],
  };

  // ── Attic: Elmstead's roof, one party wall further along ─────────────────────
  const verge = mm(25);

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

  /**
   * A flat-roofed box dormer (owner): 6 m wide, centred along the house, whose flat roof's top stands 2.8 m above
   * the attic floor. It is a shed roof at pitch 0, and its depth is where the host roof rises to meet it.
   * Its front wall stands upSlope up the roof; the wall's height is what remains to reach the top.
   */
  const dormerWidth = 6000;
  const dormerTop = 2800;
  const dormerRoofThickness = 150;
  // One dormer, two windows (owner): the window design has two equal panes either side of a 600 mm bar, and a divider wall
  // of that width (below) stands in the bar's place, proud of the front face, so the dividing wall reads from outside.
  const dormerWindowType = windowComponent(`window-type-${n}-dormer`, "Twin dormer window", {
    frame: { width: mm(100) },
    glazing: { columns: [1, 1], rows: [1], barWidth: mm(600) },
  });
  const boxDormer = (id: string, plane: typeof frontPlane, planePitch: number, eavesHeight: number, flush = false) => {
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
            sillHeight: mm(Math.round(flatTop - (atticFloor - streetLevel) - surface + 300)),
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

  /**
   * Elmstead's gabled dormer (../elmstead/attic/dormers.ts): a 2 m window between 100 mm cheeks under a 32 degree gable, its
   * front face in line with the knee wall, 1.2 m high from a 100 mm sill. The depth runs the gable's level eaves back to the
   * host roof. The dormers stand over the first-floor bay, the rear one in line with the front one, as at Elmstead.
   */
  const gabledDormer = (
    id: string,
    plane: typeof frontPlane,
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
  const rearWindowWidth = mm(o.rearGableWindowWidth ?? dormerWindowWidth);
  // Elmstead's centre line over its bay, moved along the front as the bay is.
  const gableCentreY = bayY(frontDormerCentreY);
  /** Plan y of the rear dormer's centre line: over the bay's, less the shift towards the previous house. */
  const rearDormerCentreY = sub(gableCentreY, mm(o.rearDormerTowardsPrevious ?? 0));
  /** Plan y of the rear dormer's high-y side. */
  const rearDormerHighY = rearDormerCentreY + (Number(rearWindowWidth) + 2 * Number(dormerCheekT)) / 2;

  // The front parapet is Elmstead's: a 1000 mm wall at the front edge across the whole front, with a stone
  // coping on it. The far end has no return (owner). On the party line the return is this model's alone (below).
  const parapetHeight = mm(1000);
  // The party line's parapet return (owner) and chimney both belong to this model, not Elmstead's. The return is
  // 400 mm thick (owner), centred on the line and on the chimney, so it stands 200 mm over Elmstead's side too.
  // That covers the inner 25 mm of the front gutter's outlet hole there (its edge is 175 mm in from the line).
  const partyReturnHalf = 200;
  const returnLength = Math.floor(frontT + runFor(parapetHeight - frontEaves, pitch.front));

  /** A gable's top edge in (along from the front, up). */
  const gableProfile = [
    { along: mm(0), up: frontEaves },
    { along: frontT, up: frontEaves },
    { along: ridgeX, up: ridgeHeight },
    { along: W, up: rearEaves },
  ];

  const capOverhang = 20;
  const parapetCap = slab(
    `slab-${n}-parapet-cap`,
    [
      pt(mm(-capOverhang), mm(D + capOverhang)),
      pt(mm(frontT + capOverhang), mm(D + capOverhang)),
      pt(mm(frontT + capOverhang), mm(partyReturnHalf + capOverhang)),
      pt(mm(returnLength), mm(partyReturnHalf + capOverhang)),
      pt(mm(returnLength), mm(-partyReturnHalf - capOverhang)),
      pt(mm(-capOverhang), mm(-partyReturnHalf - capOverhang)),
    ],
    // A slab hangs down from its top: the top is the parapet's top plus the 50 mm.
    { thickness: mm(50), elevationOffset: mm(parapetHeight + 50), material: "paving", name: "Parapet coping" },
  );

  const attic: Storey = {
    id: `storey-${n}-attic`,
    name: "Attic",
    elevation: atticFloor,
    // The gable ends: the party wall (this house's south wall) and its far end wall.
    walls: [
      ...(gable
        ? []
        : [
            divider(`wall-${n}-dormer-divider-front`, frontDormerFaceX, 1),
            divider(`wall-${n}-dormer-divider-rear`, rearDormerFaceX, -1),
          ]),
      // The short wall the rear slope's underside meets, Elmstead's: the rear wall carried up through the attic floor to the
      // roof's eaves height, between the two gables. Without it the slab and the roof leave a 200 mm slit along the rear.
      wall(`wall-${n}-attic-rear`, pt(W, wallT), pt(W, sub(D, wallT)), {
        thickness: wallT,
        height: rearEaves,
        justification: "left",
      }),
      wall(`wall-${n}-attic-south`, pt(mm(0), mm(0)), pt(W, mm(0)), {
        thickness: wallT,
        justification: "left",
        profile: gableProfile,
      }),
      wall(`wall-${n}-attic-north`, pt(W, D), pt(mm(0), D), {
        thickness: wallT,
        justification: "left",
        profile: gableProfile.map((p) => ({ ...p, along: mm(W - p.along) })).reverse(),
      }),
      wall(`wall-${n}-attic-front`, pt(mm(0), D), pt(mm(0), mm(0)), {
        thickness: frontT,
        height: parapetHeight,
        justification: "left",
      }),
      wall(
        `wall-${n}-attic-return-party`,
        pt(mm(0), mm(-partyReturnHalf)),
        pt(mm(returnLength), mm(-partyReturnHalf)),
        {
          thickness: mm(2 * partyReturnHalf),
          height: parapetHeight,
          justification: "left",
        },
      ),
    ],
    // The roof window: Elmstead's Velux size (780 x 980), centred between the rear dormer's high-y cheek and the party wall's inner face (less any shift towards it), on the
    // rear plane, whose eaves run from the low-y end. Where it stands up the slope is a guess.
    openings: o.rearRoofWindow
      ? [
          roofWindow(
            `roof-window-${n}-rear`,
            rearPlane,
            {
              alongEaves: mm(
                Math.round((rearDormerHighY + (D - wallT)) / 2 - 390 + (o.rearRoofWindowTowardsNext ?? 0)),
              ),
              upSlope: mm(1800),
            },
            roofWindowType,
            { width: mm(780), height: mm(980) },
            { name: "Rear roof window" },
          ),
        ]
      : [],
    slabs: [slab(`slab-${n}-attic`, footprint, { thickness: mm(200) }), parapetCap],
    rooms: [],
    roofs: [roof(`roof-${n}`, [frontPlane, rearPlane], { name: "Main roof" })],
    // The party wall's chimney, shared with Elmstead and so straddling the line (owner): 2000 mm wide front to back
    // and 690 mm deep (each wall's 350 mm, less 5 mm inset on both outer faces), on the ridge's line. Its height, cap and
    // pots are the end stack's at Elmstead, again provisional.
    chimneys: [
      chimney(`chimney-${n}-party`, pt(sub(ridgeX, mm(1000)), mm(-345)), pt(add(ridgeX, mm(1000)), mm(-345)), {
        thickness: mm(690),
        bottom: mm(-200),
        top: mm(4460),
        justification: "left",
        cap: { projection: mm(75), thickness: mm(150) },
        pots: { count: 4, diameter: mm(250), height: mm(300) },
        name: "Party chimney",
      }),
    ],
    dormers: gable
      ? [
          // The front plane's eaves run from the high-y end, the rear's from the low-y end, as at Elmstead.
          gabledDormer(
            `dormer-${n}-front`,
            frontPlane,
            pitch.front,
            frontDormerFromEaves,
            sub(D, add(gableCentreY, divRound(gableDormerWidth, 2))),
            frontDormerWindowType,
          ),
          gabledDormer(
            `dormer-${n}-rear`,
            rearPlane,
            pitch.rear,
            rearDormerFromEaves,
            sub(rearDormerCentreY, divRound(add(rearWindowWidth, mm(2 * dormerCheekT)), 2)),
            dormerWindowGableType,
            rearWindowWidth,
          ),
        ]
      : [
          boxDormer(`dormer-${n}-front`, frontPlane, pitch.front, frontEaves),
          boxDormer(`dormer-${n}-rear`, rearPlane, pitch.rear, rearEaves, flushRear),
        ],
  };

  // ── Steps down to the basement, Elmstead's, at the party-wall corner ──────────────────────────────
  // Six steps climb from the basement's front strip to a 900 mm square top landing at the corner, one riser
  // below the street, and a final rise steps out through the railing gap onto the pavement.
  const basementStairWidth = mm(900);
  // The stair is solid, as Elmstead's is: the flight is filled under its treads, and the landing is a block as deep
  // as its top is high above the basement floor (six of the seven risers from the basement to the street).
  const basementStairRiser = (streetLevel - basementFloor) / 7;
  const basementStairCentreX = mm(-450);
  const basementStairBottomY = mm(basementStairWidth + frontStepGoing * 5);
  basement.stairs = [
    ...(basement.stairs ?? []),
    stair(`stair-${n}-basement`, street, [
      stairFlight(
        `stair-flight-${n}-basement`,
        pt(basementStairCentreX, basementStairBottomY),
        pt(basementStairCentreX, basementStairWidth),
        { width: basementStairWidth, risers: 6, solid: true },
      ),
      stairLanding(
        `stair-landing-${n}-basement`,
        [
          pt(mm(-basementStairWidth), mm(0)),
          pt(mm(0), mm(0)),
          pt(mm(0), basementStairWidth),
          pt(mm(-basementStairWidth), basementStairWidth),
        ],
        { thickness: mm(Math.ceil(basementStairRiser * 6)) },
      ),
    ]),
  ];

  return defineBuilding({
    project: { id: `project-elmstead-${n}`, name: o.name },
    site: { id: `site-elmstead-${n}`, name: `${o.name} site` },
    building: {
      id: `building-elmstead-${n}`,
      name: o.name,
      // The street is the ground, as at Elmstead.
      groundLevel: streetLevel,
    },
    components: {
      doors: [frontDoor],
      windows: [
        fanlight,
        // The lantern's and the bifold's types are the extension's: no other element of the house uses them.
        ...(ext || o.rearRoofWindow ? [roofWindowType] : []),
        ...(flat && split?.sideWindows ? [sideWindowType] : []),
        frontWindow,
        bayWindow,
        crossBarWindow,
        crossWindow,
        ...(gable ? [frontDormerWindowType, dormerWindowGableType] : [dormerWindowType]),
        ...(ext ? [bifoldWindowType] : []),
      ],
    },
    storeys: [basement, gardenStorey, street, ground, first, attic],
  });
}
