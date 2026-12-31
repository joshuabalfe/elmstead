/**
 * The street behind Elmstead: plain two-storey terraced houses whose rear gardens back onto Elmstead's rear boundary wall. Each house
 * is a model of its own that Elmstead refers to as grey context (see ../index.ts), built here from its plot.
 *
 * The plot is Elmstead's continued: the party line stays straight (y = `highY`) and the other boundary carries on at the garden's taper,
 * so the plot narrows from the rear wall to the street. The house stands at the street end of the plot with its front facing +x (away
 * from Elmstead), a rear extension behind it on the end side, and the rest of the plot is patio (owner), one paving slab.
 *
 * Everything the owner has not given is a guess, named below and marked as one. The owner has given: the plot's length, an 8 m deep
 * main house, about 6 m wide at the front, with a gabled roof whose gable shows at the end of the terrace, and a two-storey extension about 3.5 m wide and 6.5 m deep
 * with its gable facing the rear.
 *
 * Its origin is Elmstead's, so a house is placed at (0, 0) and its coordinates are Elmstead's.
 */
import {
  defineBuilding,
  doorComponent,
  deg,
  door,
  mm,
  pt,
  riseOver,
  roof,
  roofPlane,
  slab,
  wall,
  window,
  windowComponent,
  type BuildingModel,
  type Mm,
  type Point,
  type Storey,
  type Wall,
} from "../../../src/backend/model/index.js";
import { gardenOuterX } from "../garden.js";
import { coreD, gardenTop, streetFloor } from "../shared.js";
import { houseDepth } from "./picton-road-terrace.js";

/** The plot: Elmstead's continued, as numbers in Elmstead's coordinates (plan mm). */
export interface BackStreetPlot {
  /** Plan x of the plot's rear edge, where it meets Elmstead's rear boundary wall's outer face. */
  startX: number;
  /** How long the plot runs from `startX` to the street, front to back (owner). */
  length: number;
  /** Plan y of the straight party line (high y). */
  highY: number;
  /** Plan y of the other boundary, the end of the terrace's side, at `startX`. */
  lowY: number;
  /** How far that boundary moves towards `highY` per mm along x: the garden's taper continued. */
  taper: number;
}

/** What is known of one house and what is guessed. Sizes are mm. */
export interface BackStreetHouse {
  /** Names the house in every id. */
  slug: string;
  name: string;
  plot: BackStreetPlot;
  /**
   * The main house's depth (x), owner, and how far its end wall's line drops towards the boundary's low-y side from its rear end to its
   * front end. The end wall runs along the tapered boundary, so the house is as wide as the plot where it stands. A gable's profile has
   * to end at the wall's exact length, and `along` is whole mm, so the run and rise are a whole-mm pair whose length is whole too
   * (7995 and 400 make 8005): the nearest to 8 m and the boundary's slope, within 30 mm of the boundary and on the plot's side of it.
   */
  mainDepth: number;
  mainEndRise: number;
  /** The rear extension: across (y, measured from the boundary) and deep (x), on the end side, owner. */
  extWidth: number;
  /** Likewise the extension's end wall, a whole-mm pair that is a whole length: 6475 and 360 make 6485. */
  extDepth: number;
  extEndRise: number;
  /** Whether the house has the rear extension; the figures above are ignored when it has not. */
  extension: boolean;
  /** The end of the terrace has windows in its end wall; a house between two others would not. */
  endOfTerrace: boolean;
  /** The extension's ground floor opens onto the patio through glazed double doors instead of a window (house 2, from the owner's photo). */
  extFrenchDoors?: boolean;
  /**
   * A single-storey extension behind the two-storey one, this deep and as wide as it (house 3, from the owner's photo), under a lean-to roof
   * against the two-storey one's gable, with glazed doors in its rear wall. Needs the extension.
   */
  rearSingleDepth?: number;
  /** How many windows the extension's gable has on the first floor, spaced across it (1 when omitted: house 3's has three). */
  extGableWindows?: number;
  /**
   * A single-storey extension as deep as the main one, filling the plot's width beside it on the high-y side (house 2, from the owner's photo),
   * under a low lean-to roof against the main rear wall. Needs the extension.
   */
  sideExtension?: boolean;
  /** Its roof: the low lean-to (house 2's, the default) or a flat one on its walls (house 4's, from the owner's reading of the photo). */
  /**
   * A large shed in the back garden, leaning against the plot's back wall (the garden wall of the house in front, at the plot's rear edge)
   * across the plot's whole width between the fences, this deep (owner: houses 3 to 5, about 4 m): a front wall and a mono-pitch roof
   * rising to the full height of the back wall, `wallHeight` (the garden wall's, above the garden it stands on). The side fences are its sides.
   */
  shed?: { depth: number; wallHeight: number };
  /** The two-storey extension's eaves height above the floor (5000 like the main house when omitted: house 5's walls and ridge are higher, from the owner's reading). */
  extEavesHeight?: number;
  /** The two-storey extension's roof: a gable to the rear (the default) or flat, all four walls to the eaves (house 4's, from the owner's reading). */
  extRoofKind?: "gable" | "flat";
  sideRoofKind?: "lean-to" | "flat";
  /** Where the fence ends, plan x: short of the extension of the house beyond the party line, whose wall stands on the line from there. By default the main house's rear wall. */
  fenceEndX?: number;
}

// ── Guesses (the owner has not given these) ──────────────────────────────────────────────────────────────────────
/** GUESS: a roof pitch of 35 degrees on both the main roof and the extension's. */
export const pitch = 35;
/** GUESS: the eaves, two storeys of 2.5 m, above the ground floor. */
export const eavesHeight = 5000;
/** GUESS: 220 mm walls, 200 mm roof. */
export const wallT = 220;
export const roofT = 200;
/** GUESS, read off the owner's photo: the end-side stone wall, 450 mm thick and 1.8 m high, its gate gap 3.5 m wide (owner: the same as the terrace across the street's, ./culver-opposite.ts) and the pier beside it 700 mm long. */
const boundaryWallT = 450;
const boundaryWallHeight = 1800;
export const gateWidth = 3500;
export const gatePierLength = 700;
/** GUESS: the paving's thickness. */
const pavingT = 100;
/** GUESS: the shed's front wall's height, and its roof's and wall's thickness; the roof's pitch follows from reaching the back wall's top. */
const shedEavesHeight = 2200;
const shedWallT = 50;
const shedRoofT = 100;
/** How far a main house's walls and roof stand in from a party wall: 5 mm, so neighbours show a 10 mm line between them (as the Picton Road houses' verge and the Trafalgar Road terrace's `seam`). */
const verge = 5;
/** GUESS (owner: usually about 3 m on this street, higher than the Picton Road houses' 1.8 m): the party fence, 50 mm thick, 3 m high. */
const fenceT = 50;
const fenceHeight = 3000;

const door1 = doorComponent("door-type-back-street", "Front door", { frame: { width: mm(50) } });
const window1 = windowComponent("window-type-back-street", "Window", {
  frame: { width: mm(70) },
  glazing: { columns: [1, 1], rows: [1], barWidth: mm(50) },
});

const frenchDoor1 = doorComponent("door-type-back-street-french", "French doors", {
  frame: { width: mm(60) },
  glazing: { columns: [1, 1, 1, 1], rows: [1], barWidth: mm(50) },
});

/** GUESS: the single-storey extension's eaves, and the shallow pitch of its lean-to roof, which stays under the first floor's windows. */
const sideEavesHeight = 2600;
const sidePitch = 5;

const patio1 = doorComponent("door-type-back-street-patio", "Patio doors", {
  frame: { width: mm(60) },
  glazing: { columns: [1, 1], rows: [1], barWidth: mm(50) },
});
const sliding1 = doorComponent("door-type-back-street-glazed", "Bifold doors", {
  frame: { width: mm(60) },
  glazing: { columns: [1, 1, 1, 1, 1], rows: [1], barWidth: mm(50) },
});

const rm = (n: number): Mm => mm(Math.round(n));

/** The plot's low-y boundary at plan x. */
export const lowEdgeY = (p: BackStreetPlot, x: number): number => p.lowY + p.taper * (x - p.startX);

/** The plot's outline: the party line, the street line, the tapered boundary and Elmstead's rear wall's line. */
export function plotOutline(p: BackStreetPlot) {
  const endX = p.startX + p.length;
  return [
    pt(rm(p.startX), rm(p.lowY)),
    pt(rm(endX), rm(lowEdgeY(p, endX))),
    pt(rm(endX), rm(p.highY)),
    pt(rm(p.startX), rm(p.highY)),
  ];
}

/**
 * Four walls round a quadrilateral whose low-y and high-y sides are lines `yLow(x)` and `yHigh(x)` (so a side may run on the tapered
 * boundary) between plan x `x0` and `x1`; their outer faces stand on it (with `none`, all four stand to the eaves). The pair running along `gableAxis` are gables: their tops rise
 * from the eaves at both outer faces to a ridge in the middle, under a roof of this pitch. The others stand to the eaves.
 */
export function box(
  prefix: string,
  x0: number,
  x1: number,
  yLow: (x: number) => number,
  yHigh: (x: number) => number,
  gableAxis: "x" | "y" | "none",
  eavesH: number = eavesHeight,
) {
  const rise = (run: number) => riseOver(run, pitch);
  // A gable wall's top, along the wall: the underside of the roof, which is at the eaves height at the outer faces.
  const gable = (length: number, span: number, inset: number) => {
    // The checks want the profile to end at the wall's exact length, and `along` is whole mm, so the length must be whole.
    const whole = Math.round(length);
    if (Math.abs(length - whole) > 1e-6)
      throw new RangeError(`${prefix}: a gable wall's length ${length} mm is not a whole number of mm`);
    return [
      { along: mm(0), up: rm(eavesH + rise(inset)) },
      { along: mm(Math.floor(whole / 2)), up: rm(eavesH + rise(span / 2)) },
      { along: mm(whole), up: rm(eavesH + rise(inset)) },
    ];
  };
  const t = wallT;
  const opts = { thickness: mm(t), justification: "left" as const };
  const eaves = { ...opts, height: mm(eavesH) };
  const at = (x: number, y: number) => pt(rm(x), rm(y));
  // The walls run counter-clockwise with the body to the left, so the outside is always the right face (as `rectWalls`).
  // A wall along x spans the sides' full length (they may slope); one along y stands between them.
  const alongX = (id: string, a: Point, b: Point, span: number) => {
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    return wall(id, a, b, gableAxis === "x" ? { ...opts, profile: gable(length, span, 0) } : eaves);
  };
  const alongY = (id: string, x: number, from: number, to: number, face: number) =>
    wall(
      id,
      at(x, from),
      at(x, to),
      gableAxis === "y" ? { ...opts, profile: gable(Math.abs(to - from), face, t) } : eaves,
    );
  return {
    // Along x: low-y side, then high-y side. Along y: front (high x), then rear (low x).
    south: alongX(`${prefix}-south`, at(x0, yLow(x0)), at(x1, yLow(x1)), x1 - x0),
    east: alongY(`${prefix}-east`, x1, yLow(x1) + t, yHigh(x1) - t, yHigh(x1) - yLow(x1)),
    north: alongX(`${prefix}-north`, at(x1, yHigh(x1)), at(x0, yHigh(x0)), x1 - x0),
    west: alongY(`${prefix}-west`, x0, yHigh(x0) - t, yLow(x0) + t, yHigh(x0) - yLow(x0)),
  };
}

/**
 * A gable wall across a block at plan x, along y from `yFrom` to `yTo` (the inner faces of the walls it joins, so it spans `span` between their outer faces): it
 * stands to the eaves at its ends and rises to the roof's ridge in the middle, under a roof of this pitch, as one of `box`'s gable walls does. `justification`
 * puts its body to the left of its line (as an end wall's, whose outer face is on the line) or on it (a party wall's).
 */
export function gableWall(
  id: string,
  x: number,
  yFrom: number,
  yTo: number,
  span: number,
  justification: "left" | "centre",
) {
  const length = Math.abs(rm(yTo) - rm(yFrom));
  const rise = (run: number) => riseOver(run, pitch);
  return wall(id, pt(rm(x), rm(yFrom)), pt(rm(x), rm(yTo)), {
    thickness: mm(wallT),
    justification,
    profile: [
      { along: mm(0), up: rm(eavesHeight + rise(wallT)) },
      { along: mm(Math.floor(length / 2)), up: rm(eavesHeight + rise(span / 2)) },
      { along: mm(length), up: rm(eavesHeight + rise(wallT)) },
    ],
  });
}

/** A house on the street behind Elmstead, as a model of its own. */
export function backStreetHouse(h: BackStreetHouse): BuildingModel {
  const { slug: n, plot } = h;
  const endX = plot.startX + plot.length;
  const partyY = plot.highY;
  /**
   * The house's end wall runs right along the end-side boundary (owner), so the house tapers with the plot. It runs between whole-mm
   * anchors (see `mainEndRise`) a few mm inside the boundary: the street end's, the main house's rear end's and the extension's.
   */
  const frontLowY = Math.round(lowEdgeY(plot, endX));
  const rearLowY = frontLowY - h.mainEndRise;
  const extRearLowY = rearLowY - h.extEndRise;
  const boundary = (x: number) => {
    const rear = endX - h.mainDepth;
    const extRear = rear - h.extDepth;
    return x >= rear
      ? rearLowY + ((frontLowY - rearLowY) * (x - rear)) / h.mainDepth
      : extRearLowY + ((rearLowY - extRearLowY) * (x - extRear)) / h.extDepth;
  };
  // The main house (owner): its front wall's outer face on the street line, at the front of the plot, its party wall on the party
  // line and its end wall on the tapered boundary, so it is the plot's width (about 6 m) at the front and wider behind.
  const frontX = endX;
  const rearX = frontX - h.mainDepth;
  // The main house stands a verge in from each party wall (as the Picton Road houses do), and so does its roof, so neighbouring houses show a thin line between them
  // on the facade and the roof, over the party wall. The end house of the terrace has its end wall and gable roof on the boundary.
  const roofLow = (x: number) => boundary(x) + (h.endOfTerrace ? 0 : verge);
  const roofHigh = partyY - verge;
  const main = box(`wall-${n}-main`, rearX, frontX, roofLow, () => roofHigh, "x");
  // The extension (owner): behind the main house, on the end side, its end wall on the boundary too, its gable facing the rear.
  const extRearX = rearX - (h.extension ? h.extDepth : 0);
  const rearSingleX = extRearX - (h.extension ? (h.rearSingleDepth ?? 0) : 0);
  const extHigh = (x: number) => boundary(x) + h.extWidth;
  const fenceEndX = h.fenceEndX ?? rearX;
  const extEaves = h.extEavesHeight ?? eavesHeight;
  const ext = h.extension
    ? box(`wall-${n}-ext`, extRearX, rearX, boundary, extHigh, h.extRoofKind === "flat" ? "none" : "y", extEaves)
    : undefined;
  // The single-storey extension (owner's photo): behind the main house on the high-y side, filling the plot's width beside the extension. It
  // shares the extension's north wall as its south one, so it has a rear wall and a party wall, both to its own eaves height.
  const sideEdge = h.sideExtension && ext ? extHigh(extRearX) : undefined;
  const sideWalls =
    sideEdge === undefined
      ? []
      : [
          wall(`wall-${n}-side-north`, pt(rm(rearX), rm(partyY)), pt(rm(extRearX), rm(partyY)), {
            thickness: mm(wallT),
            justification: "left",
            height: mm(sideEavesHeight),
          }),
          wall(`wall-${n}-side-west`, pt(rm(extRearX), rm(partyY - wallT)), pt(rm(extRearX), rm(sideEdge)), {
            thickness: mm(wallT),
            justification: "left",
            height: mm(sideEavesHeight),
          }),
        ];

  // The rear single-storey extension (owner's photo): behind the two-storey one, as wide as it, its three walls to its own eaves height.
  const rearSingleWalls = rearSingleX === extRearX ? [] : singleStorey(rearSingleX, extRearX);
  function singleStorey(x0: number, x1: number): Wall[] {
    const opts = { thickness: mm(wallT), justification: "left" as const, height: mm(sideEavesHeight) };
    const at = (x: number, y: number) => pt(rm(x), rm(y));
    return [
      wall(`wall-${n}-rear-south`, at(x0, boundary(x0)), at(x1, boundary(x1)), opts),
      wall(`wall-${n}-rear-north`, at(x1, extHigh(x1)), at(x0, extHigh(x0)), opts),
      wall(`wall-${n}-rear-west`, at(x0, extHigh(x0) - wallT), at(x0, boundary(x0) + wallT), opts),
    ];
  }

  // ── Roofs ────────────────────────────────────────────────────────────────────────────────────────────────────
  const slopeOf = (
    eaves: Parameters<typeof roofPlane>[2]["eaves"],
    outline: ReturnType<typeof pt>[],
    id: string,
    eavesH = eavesHeight,
  ) => roofPlane(id, outline, { eaves, eavesHeight: mm(eavesH), pitch: deg(pitch), thickness: mm(roofT) });
  const p = (x: number, y: number) => pt(rm(x), rm(y));
  const ridgeX = (frontX + rearX) / 2;
  const mainRoof = roof(
    `roof-${n}-main`,
    [
      // The front slope's eaves run +y with the ridge to their left (-x); the rear slope's run -y with the ridge to their left (+x).
      slopeOf(
        { start: p(frontX, roofLow(frontX)), end: p(frontX, roofHigh) },
        [p(ridgeX, roofLow(ridgeX)), p(frontX, roofLow(frontX)), p(frontX, roofHigh), p(ridgeX, roofHigh)],
        `roof-${n}-front`,
      ),
      slopeOf(
        { start: p(rearX, roofHigh), end: p(rearX, roofLow(rearX)) },
        [p(rearX, roofLow(rearX)), p(ridgeX, roofLow(ridgeX)), p(ridgeX, roofHigh), p(rearX, roofHigh)],
        `roof-${n}-rear`,
      ),
    ],
    { name: "Main roof" },
  );
  // The extension's roof runs on under the main roof's rear slope until its ridge meets it: the main slope rises as fast as the
  // extension's does towards its ridge, so that is half the extension's width past the main rear wall. Its eaves and ridge run
  // parallel to the boundary, as its walls do.
  // A higher extension meets it further on, by the extra height over the main slope's pitch.
  const extMeetX = rearX + h.extWidth / 2 + (extEaves - eavesHeight) / Math.tan((pitch * Math.PI) / 180);
  const extMid = (x: number) => boundary(x) + h.extWidth / 2;
  const extFlat = h.extRoofKind === "flat";
  const extRoof =
    !h.extension || extFlat
      ? undefined
      : roof(
          `roof-${n}-ext`,
          [
            slopeOf(
              { start: p(extRearX, boundary(extRearX)), end: p(extMeetX, boundary(extMeetX)) },
              [
                p(extRearX, boundary(extRearX)),
                p(extMeetX, boundary(extMeetX)),
                p(extMeetX, extMid(extMeetX)),
                p(extRearX, extMid(extRearX)),
              ],
              `roof-${n}-ext-low`,
              extEaves,
            ),
            slopeOf(
              { start: p(extMeetX, extHigh(extMeetX)), end: p(extRearX, extHigh(extRearX)) },
              [
                p(extRearX, extMid(extRearX)),
                p(extMeetX, extMid(extMeetX)),
                p(extMeetX, extHigh(extMeetX)),
                p(extRearX, extHigh(extRearX)),
              ],
              `roof-${n}-ext-high`,
              extEaves,
            ),
          ],
          { name: "Extension roof" },
        );

  // The lean-to rises from the rear eaves, towards the main rear wall.
  const sideFlat = h.sideRoofKind === "flat";
  const sideRoof =
    sideEdge === undefined || sideFlat
      ? undefined
      : roof(
          `roof-${n}-side`,
          [
            roofPlane(
              `roof-${n}-side-plane`,
              [p(extRearX, sideEdge), p(rearX, sideEdge), p(rearX, partyY), p(extRearX, partyY)],
              {
                eaves: { start: p(extRearX, partyY), end: p(extRearX, sideEdge) },
                eavesHeight: mm(sideEavesHeight),
                pitch: deg(sidePitch),
                thickness: mm(roofT),
              },
            ),
          ],
          { name: "Single-storey extension roof" },
        );

  // Its lean-to rises from the rear eaves, towards the two-storey extension's gable.
  const rearSingleRoof =
    rearSingleX === extRearX
      ? undefined
      : roof(
          `roof-${n}-single`,
          [
            roofPlane(
              `roof-${n}-single-plane`,
              [
                p(rearSingleX, boundary(rearSingleX)),
                p(extRearX, boundary(extRearX)),
                p(extRearX, extHigh(extRearX)),
                p(rearSingleX, extHigh(rearSingleX)),
              ],
              {
                eaves: { start: p(rearSingleX, extHigh(rearSingleX)), end: p(rearSingleX, boundary(rearSingleX)) },
                eavesHeight: mm(sideEavesHeight),
                pitch: deg(sidePitch),
                thickness: mm(roofT),
              },
            ),
          ],
          { name: "Rear single-storey extension roof" },
        );

  // ── A plain door and windows (GUESS: positions and sizes) ────────────────────────────────────────────────────
  const lengthOf = (w: Wall) => Math.hypot(w.end.x - w.start.x, w.end.y - w.start.y);
  const centre = (w: Wall, width: number) => rm((lengthOf(w) - width) / 2);
  const win = (id: string, w: Wall, offset: Mm, sill: number, width = 1000, height = 1300) =>
    window(`window-${n}-${id}`, w, offset, window1, { width: mm(width), height: mm(height), sillHeight: mm(sill) });
  // Patio doors in the single-storey extension's rear wall (owner: houses 2, 4 and 5), inset 350 mm from each corner, to 2.4 m at most.
  const sideWest = sideWalls[1];
  const patioWidth = sideWest ? Math.min(2400, Math.round(lengthOf(sideWest) - 700)) : 0;
  // The rear bifold doors (owner): the extension's full width less 2 m.
  const bifoldWidth = h.extWidth - 2000;
  const frontLength = lengthOf(main.east);
  const openings = [
    // The front: the door towards the end of the terrace, windows beside it and above.
    door(`door-${n}-front`, main.east, rm(frontLength * 0.2), door1, { width: mm(900), height: mm(2100) }),
    win("front-ground", main.east, rm(frontLength * 0.55), 900),
    win("front-first-1", main.east, rm(frontLength * 0.2), 3400),
    win("front-first-2", main.east, rm(frontLength * 0.6), 3400),
    // The extension's gable and the main rear wall beside it.
    ...(sideWest
      ? [
          door(`door-${n}-side-rear`, sideWest, centre(sideWest, patioWidth), patio1, {
            width: mm(patioWidth),
            height: mm(2100),
          }),
        ]
      : []),
    ...(ext && rearSingleRoof
      ? [
          // The gable's windows stand over the single-storey roof; the glazed doors are in its rear wall.
          ...Array.from({ length: h.extGableWindows ?? 1 }, (_, i) =>
            win(
              `ext-rear-first-${i + 1}`,
              ext.west,
              rm((lengthOf(ext.west) * (i + 0.5)) / (h.extGableWindows ?? 1) - 500),
              3400,
            ),
          ),
          door(`door-${n}-rear`, rearSingleWalls[2]!, centre(rearSingleWalls[2]!, bifoldWidth), sliding1, {
            width: mm(bifoldWidth),
            height: mm(2100),
          }),
        ]
      : []),
    ...(ext && !rearSingleRoof
      ? [
          h.extFrenchDoors
            ? door(`door-${n}-ext-rear`, ext.west, centre(ext.west, 1800), frenchDoor1, {
                width: mm(1800),
                height: mm(2100),
              })
            : win("ext-rear-ground", ext.west, centre(ext.west, 1000), 900),
          win("ext-rear-first", ext.west, centre(ext.west, 1000), 3400),
        ]
      : []),
    ...(h.endOfTerrace
      ? [
          win("end-ground", main.south, centre(main.south, 1000), 900),
          win("end-first", main.south, centre(main.south, 1000), 3400),
        ]
      : []),
  ];

  // ── The end side's stone wall (owner's photo): from Elmstead's rear wall to the extension's rear corner along the boundary itself, its
  // outer face on it as Elmstead's own boundary wall's is, with the gate gap near the house between a long wall and a short pier against
  // the extension. Two walls, not an opening, as the gap is open above. The gate leaf is not modelled.
  const stone = (id: string, fromX: number, toX: number) =>
    wall(id, pt(rm(fromX), rm(lowEdgeY(plot, fromX))), pt(rm(toX), rm(lowEdgeY(plot, toX))), {
      thickness: mm(boundaryWallT),
      height: mm(boundaryWallHeight),
      justification: "left",
      material: "stone",
      name: "Dry stone boundary wall",
    });
  const gateStartX = extRearX - gatePierLength - gateWidth;
  const boundaryWalls = h.endOfTerrace
    ? [
        stone(`wall-${n}-boundary-long`, plot.startX, gateStartX),
        stone(`wall-${n}-boundary-pier`, extRearX - gatePierLength, extRearX),
      ]
    : [];

  // ── The party fence, as the Picton Road houses have (terrace/garden.ts): a thin wall on the house's high-y line with its face on the line
  // and its body inside the plot, from the plot's rear edge to the next house's extension, whose wall stands on the line from there; the last
  // house has no neighbour, so its fence runs on to its own rear wall.
  const fence = wall(`wall-${n}-party-fence`, pt(rm(plot.startX), rm(partyY)), pt(rm(fenceEndX), rm(partyY)), {
    thickness: mm(fenceT),
    height: mm(fenceHeight),
    justification: "right",
    name: "Party fence",
  });

  // ── The shed (owner): across the plot between the fences, against the back wall, its roof rising to it. Its sides are the fences (3 m,
  // higher than it), and its front wall stops short of the high-y fence's body, so they do not overlap.
  const shedWalls: Wall[] = [];
  let shedRoof: ReturnType<typeof roof> | undefined;
  if (h.shed) {
    const shedFrontX = plot.startX + h.shed.depth;
    const shedHigh = partyY - fenceT;
    const shedLow = plot.lowY;
    // The roof's top surface meets the top of the garden wall behind it (owner): the wall stands on the garden's level, below this floor.
    const wallTop = Number(gardenTop) + h.shed.wallHeight - Number(streetFloor.elevation);
    const shedPitch = (Math.atan((wallTop - shedRoofT - shedEavesHeight) / h.shed.depth) * 180) / Math.PI;
    shedWalls.push(
      wall(`wall-${n}-shed-front`, pt(rm(shedFrontX), rm(shedLow)), pt(rm(shedFrontX), rm(shedHigh)), {
        thickness: mm(shedWallT),
        justification: "left",
        height: mm(shedEavesHeight),
        name: "Shed front",
      }),
    );
    shedRoof = roof(
      `roof-${n}-shed`,
      [
        roofPlane(
          `roof-${n}-shed-plane`,
          [
            pt(rm(shedFrontX), rm(shedHigh)),
            pt(rm(plot.startX), rm(shedHigh)),
            pt(rm(plot.startX), rm(shedLow)),
            pt(rm(shedFrontX), rm(shedLow)),
          ],
          {
            eaves: { start: pt(rm(shedFrontX), rm(shedLow)), end: pt(rm(shedFrontX), rm(shedHigh)) },
            eavesHeight: mm(shedEavesHeight),
            pitch: deg(shedPitch),
            thickness: mm(shedRoofT),
          },
        ),
      ],
      { name: "Shed roof" },
    );
  }

  // ── The ground: patio over the whole plot (owner) ────────────────────────
  const ground = slab(`slab-${n}-plot`, plotOutline(plot), {
    thickness: mm(pavingT),
    material: "paving",
    name: "Plot paving",
  });

  const storey: Storey = {
    id: `storey-${n}`,
    name: h.name,
    elevation: streetFloor.elevation,
    // The extension's east wall would stand against the main house's rear wall, which is left whole.
    walls: [
      ...Object.values(main),
      ...(ext ? [ext.south, ext.north, ext.west] : []),
      ...sideWalls,
      ...rearSingleWalls,
      ...shedWalls,
      ...boundaryWalls,
      fence,
    ],
    openings,
    rooms: [],
    slabs: [
      ground,
      // A flat roof is a slab over the walls' tops, as the terrace houses' flat extensions have.
      ...(ext && extFlat
        ? [
            slab(
              `slab-${n}-ext-roof`,
              [
                pt(rm(extRearX), rm(boundary(extRearX))),
                pt(rm(rearX), rm(boundary(rearX))),
                pt(rm(rearX), rm(extHigh(rearX))),
                pt(rm(extRearX), rm(extHigh(extRearX))),
              ],
              { thickness: mm(150), elevationOffset: mm(extEaves + 150), name: "Extension flat roof" },
            ),
          ]
        : []),
      ...(sideEdge !== undefined && sideFlat
        ? [
            slab(
              `slab-${n}-side-roof`,
              [
                pt(rm(extRearX), rm(sideEdge)),
                pt(rm(rearX), rm(sideEdge)),
                pt(rm(rearX), rm(partyY)),
                pt(rm(extRearX), rm(partyY)),
              ],
              {
                thickness: mm(150),
                elevationOffset: mm(sideEavesHeight + 150),
                name: "Single-storey extension flat roof",
              },
            ),
          ]
        : []),
    ],
    roofs: [
      mainRoof,
      ...(extRoof ? [extRoof] : []),
      ...(sideRoof ? [sideRoof] : []),
      ...(rearSingleRoof ? [rearSingleRoof] : []),
      ...(shedRoof ? [shedRoof] : []),
    ],
  };
  return defineBuilding({
    project: { id: `project-${n}`, name: h.name },
    site: { id: `site-${n}`, name: `${h.name} site` },
    building: { id: `building-${n}`, name: h.name, groundLevel: streetFloor.elevation },
    components: {
      doors: [
        door1,
        ...(h.extFrenchDoors ? [frenchDoor1] : []),
        ...(rearSingleRoof ? [sliding1] : []),
        ...(sideWest ? [patio1] : []),
      ],
      windows: [window1],
    },
    storeys: [storey],
  });
}

/** The owner's figures for the street's first house: an 8 m deep main house, about 6 m wide at the street, and a 3.5 x 6.5 m extension (owner), on a 25.5 m plot. */
export const firstHouseSizes = {
  mainDepth: 7995,
  mainEndRise: 400,
  extWidth: 3500,
  extDepth: 6475,
  extEndRise: 360,
  extension: true,
  plotLength: 25500,
};

/**
 * The owner's figures again for the houses between others (2 to 5): the same 8 m main house and 3.5 x 6.5 m extension, on a straight plot
 * so the end walls are not out of square (they are party walls) and the depths are the round figures.
 */
export const straightHouseSizes = {
  mainDepth: 8000,
  mainEndRise: 0,
  extWidth: 3500,
  extDepth: 6500,
  extEndRise: 0,
  extension: false,
  plotLength: firstHouseSizes.plotLength,
};

/**
 * The plot of the street's house `k` (2 to 5), straight and one Picton Road frontage wide, so it backs onto the garden of the terrace's house
 * `k` (No 2 for house 2) and each party line is the terrace's: house 1's party line is Elmstead's, at `coreD`.
 */
export function terracePlot(k: number): BackStreetPlot {
  const lowY = coreD + (k - 2) * houseDepth;
  return {
    startX: gardenOuterX,
    length: straightHouseSizes.plotLength,
    highY: lowY + houseDepth,
    lowY,
    taper: 0,
  };
}
