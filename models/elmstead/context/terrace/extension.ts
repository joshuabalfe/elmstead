/**
 * The rear extension, the feature houses differ in most. A house has at most one of these two kinds:
 *
 * - `basement`: Sevenoaks's, the full width of the house at basement level, with its roof lantern, bifold glazing and the steps
 *   up from the patio to the garden.
 * - `split`: Elmstead's kind (../../extension.ts), tall and against the party wall with the next house, from the basement up, in
 *   Elmstead's walls and roof, with the rear windows it would cover left out. `roof: "sloped"` continues the main rear slope
 *   (No 4's, 2.5 x 3.5 m); `roof: "flat"` (owner) is a flat-roofed block instead, any depth, its roof at the bottom of the
 *   rear box dormer (Bay House's, 6 x 3.5 m).
 *
 * Each builder adds what it owns to the basement storey and says what the rest of the house needs to know in an `Extension`.
 */
import {
  add,
  centredOn,
  divRound,
  door,
  m,
  mm,
  pitchFrom,
  pt,
  roof,
  roofPlane,
  roofWindow,
  slab,
  sub,
  wall,
  window,
  windowComponent,
  type Mm,
  type Storey,
} from "../../../../src/backend/model/index.js";
import { roofAt } from "../../extension.js";
import { crossBarWindow, roofWindow as roofWindowType } from "../../components/index.js";
import {
  atticHalfLanding,
  atticRoofPitch,
  atticRoofThickness,
  brickT,
  gutterOverhang,
  mainHalfLanding,
  partyT,
} from "../../shared.js";
import type { Shell } from "./shell.js";

type WindowType = ReturnType<typeof windowComponent>;

export type ExtensionOptions =
  | { kind: "basement" }
  | { kind: "split"; roof: "sloped"; depth: number; width: number }
  | { kind: "split"; roof: "flat"; depth: number; width: number; sideWindows?: boolean };

/** What the rest of the house needs to know about its extension, or about having none. */
export interface Extension {
  /** Plan x where the sunken patio starts: the rear wall, or the extension's rear face. */
  patioStartX: Mm;
  /** Plan y of the patio's high-y side: the party wall's, or a split extension's right wall. */
  patioNorthY: Mm;
  /** Plan x the patio runs to, when the extension fixes it (a split extension's rear face); otherwise the garden's `patioDepth` does. */
  patioEndX?: Mm;
  /** Whether the garden steps climb from the patio's east wall (the basement extension's). */
  gardenSteps: boolean;
  /** Whether it stands in front of the second rear window, which is then left out. */
  coversSecondRearWindow: boolean;
  /** Window types it uses, for the building's components. */
  windowTypes: WindowType[];
  /** A split extension's contribution to the street storey. */
  street?: Pick<Storey, "walls" | "openings" | "slabs"> & { roofs?: Storey["roofs"] };
  /** A split extension's depth, which fixes the patio's. */
  splitDepth?: number;
}

export const noExtension = (s: Shell): Extension => ({
  patioStartX: s.W,
  patioNorthY: s.D,
  gardenSteps: false,
  coversSecondRearWindow: false,
  windowTypes: [],
});

/** The top of a flat extension above the street storey's floor: the attic floor, plus the host roof's top surface at the dormer's front face (and 200 mm more under a flush dormer). */
export const flatExtensionTop = (s: Shell, flushRear: boolean) =>
  mm(Math.round(s.atticFloor - s.streetLevel + s.rearSurface(s.dormerUpSlope) + (flushRear ? 200 : 0)));

// ── Sevenoaks's: the full width of the house at basement level ─────────────────────────────────────────────
export function basementExtension(s: Shell, basement: Storey): Extension {
  const { n, W, D, wallT } = s;
  // The rear extension (owner, indicative): 3.5 m deep, 3 m high overall, a 150 mm flat roof on 2.85 m walls.
  const extensionDepth = mm(3500);
  const extensionRoofT = mm(150);
  const extensionWallHeight = mm(2850);

  const eastWall = wall(`wall-${n}-extension-east`, pt(add(W, extensionDepth), mm(0)), pt(add(W, extensionDepth), D), {
    thickness: wallT,
    height: extensionWallHeight,
    justification: "left",
  });
  const bifoldWindowType = windowComponent(`window-type-${n}-bifold`, "Bifold glazing", {
    frame: { width: mm(60) },
    glazing: { columns: [1, 1, 1, 1], rows: [1], barWidth: mm(40) },
  });
  // The extension (owner): the full width of the house, 3.5 m deep and 3 m high with its flat roof. Its walls are
  // outside the house's, so its west side is the house's own rear wall.
  basement.walls.push(
    wall(`wall-${n}-extension-south`, pt(W, mm(0)), pt(add(W, extensionDepth), mm(0)), {
      thickness: wallT,
      height: extensionWallHeight,
      justification: "left" as const,
    }),
    eastWall,
    wall(`wall-${n}-extension-north`, pt(add(W, extensionDepth), D), pt(W, D), {
      thickness: wallT,
      height: extensionWallHeight,
      justification: "left" as const,
    }),
  );
  // The extension's large bifold glass door (owner), represented as a window 5 m wide and 2 m high on its rear wall, at
  // floor level, centred across the house. Four equal panels stand in for the folding leaves.
  basement.openings.push(
    window(`window-${n}-extension-bifold`, eastWall, mm(Math.round((D - 5000) / 2)), bifoldWindowType, {
      width: mm(5000),
      height: mm(2000),
      sillHeight: mm(0),
      externalSill: false,
    }),
  );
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
  basement.slabs.push(
    slab(
      `slab-${n}-lantern-kerb`,
      [pt(lanternX, lanternY0), pt(lanternEndX, lanternY0), pt(lanternEndX, lanternY1), pt(lanternX, lanternY1)],
      { thickness: lanternKerb, elevationOffset: add(lanternRoofTop, lanternKerb), name: "Lantern kerb" },
    ),
  );
  basement.roofs = [roof(`roof-${n}-lantern`, [lanternWest, lanternEast], { name: "Roof lantern" })];
  basement.openings.push(
    roofWindow(
      `roof-window-${n}-lantern-west`,
      lanternWest,
      { alongEaves: mm(200), upSlope: mm(100) },
      roofWindowType,
      { width: mm(3600), height: mm(800) },
    ),
    roofWindow(
      `roof-window-${n}-lantern-east`,
      lanternEast,
      { alongEaves: mm(200), upSlope: mm(100) },
      roofWindowType,
      { width: mm(3600), height: mm(800) },
    ),
  );

  return {
    patioStartX: add(W, extensionDepth),
    patioNorthY: D,
    gardenSteps: true,
    coversSecondRearWindow: false,
    // The lantern's and the bifold's types are the extension's: no other element of the house uses them.
    windowTypes: [roofWindowType, bifoldWindowType],
  };
}

// ── Elmstead's own kind: split-level, against the party wall with the next house ───────────────────────────────
// Elmstead's numbers (../../extension.ts, ../../shared.ts), moved to this house's frontage: its party wall is at y = D here, not Elmstead's coreD.
// Its three walls stand from the basement floor to the roof, as Elmstead's do in three storeys (basement, rear hall, half landings); here
// the part below the street is on the basement and the rest on the street storey, which has the rear hall's level. A sloped roof continues the
// main rear slope from its eaves line at the rear wall, down to the extension's rear eaves (`roofAt`), as Elmstead's does. The floors,
// the stair and the opening in the main rear wall are not modelled, only what is seen from outside.
export function splitExtension(
  s: Shell,
  split: Extract<ExtensionOptions, { kind: "split" }>,
  basement: Storey,
  flushRear: boolean,
  slug: string,
): Extension {
  const { n, W, D, streetLevel, basementFloor } = s;
  const flat = split.roof === "flat";
  const coreW = W;
  const extLength = mm(split.depth);
  const extRearX = add(W, extLength);
  const extRightY_ = sub(D, mm(split.width));
  const splitBelow = sub(streetLevel, basementFloor);

  // A split extension must stand in front of exactly the second rear window (the one it leaves out), and not the first, which the
  // basement's door lines up with too.
  const [first, second] = [0.27, 0.73].map((f) => Number(s.rearWindowAlong(f)));
  const sideY = D - split.width;
  if (sideY <= first! + s.rearWindowSize.width || sideY > second! + s.rearWindowSize.width / 2)
    throw new RangeError(
      `${slug}: a split extension ${split.width} mm wide must cover the middle of the second rear window (from y ${second}) and stop short of the first (to y ${first! + s.rearWindowSize.width})`,
    );

  /** A flat extension's top, above the street storey's floor. */
  const flatTop = flatExtensionTop(s, flushRear);
  const flatRoofT = mm(150);
  /** Height above the street storey's floor of the roof's underside at plan x: Elmstead's `roofAt` is above its attic half landing. */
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
  basement.walls.push(
    ...[splitParty, splitRear, splitRight].map((make, i) =>
      make(`${["party", "rear", "right"][i]}-basement`, { height: splitBelow }),
    ),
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

  const withSideWindows = flat && split.sideWindows === true;
  return {
    patioStartX: s.W,
    patioNorthY: extRightY_,
    patioEndX: extRearX,
    gardenSteps: false,
    coversSecondRearWindow: true,
    splitDepth: split.depth,
    windowTypes: withSideWindows ? [sideWindowType] : [],
    street: {
      walls: splitWalls,
      // Its rear wall's two openings: a door (owner), where Elmstead has the rear-hall window, and Elmstead's main half landing window above it, both centred.
      openings: [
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
        ...(withSideWindows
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
      ],
      // A sloped extension's roof: one plane from its rear eaves up to the main rear slope's eaves line, out past the eaves by the gutter overhang.
      ...(flat
        ? {}
        : {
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
          }),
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
    },
  };
}
