/**
 * The street behind Elmstead: plain two-storey terraced houses whose rear gardens back onto Elmstead's rear boundary wall. Each house
 * is a model of its own that Elmstead refers to as grey context (see ../index.ts), built here from its plot.
 *
 * The plot is Elmstead's continued: the party line stays straight (y = `highY`) and the other boundary carries on at the garden's taper,
 * so the plot narrows from the rear wall to the street. The house stands at the street end of the plot with its front facing +x (away
 * from Elmstead), a rear extension behind it against the party wall, and the rest of the plot is patio (owner), one paving slab.
 *
 * Everything the owner has not given is a guess, named below and marked as one. The owner has given: the plot's length, a 6 x 8 m
 * main house with a gabled roof whose gable shows at the end of the terrace, and a two-storey extension about 3 m wide and 6.5 m deep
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
  type Storey,
  type Wall,
} from "../../../src/backend/model/index.js";
import { streetFloor } from "../shared.js";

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
  /** The main house: across the plot (y) and deep (x), owner. */
  mainWidth: number;
  mainDepth: number;
  /** The rear extension: across (y) and deep (x), against the party wall, owner. */
  extWidth: number;
  extDepth: number;
  /** The end of the terrace has windows in its end wall; a house between two others would not. */
  endOfTerrace: boolean;
}

// ── Guesses (the owner has not given these) ──────────────────────────────────────────────────────────────────────
/** GUESS: the front yard between the street line and the front wall, paved like the rest. */
const frontYard = 1000;
/** GUESS: a roof pitch of 35 degrees on both the main roof and the extension's. */
const pitch = 35;
/** GUESS: the eaves, two storeys of 2.5 m, above the ground floor. */
const eavesHeight = 5000;
/** GUESS: 220 mm walls, 200 mm roof. */
const wallT = 220;
const roofT = 200;
/** GUESS: the paving's thickness. */
const pavingT = 100;

const door1 = doorComponent("door-type-back-street", "Front door", { frame: { width: mm(50) } });
const window1 = windowComponent("window-type-back-street", "Window", {
  frame: { width: mm(70) },
  glazing: { columns: [1, 1], rows: [1], barWidth: mm(50) },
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
 * Four walls whose outer faces form [x0, x1] x [y0, y1]. The pair running along `gableAxis` are gables: their tops rise from the
 * eaves at both outer faces to a ridge in the middle, under a roof of this pitch. The others stand to the eaves.
 */
function box(prefix: string, x0: number, x1: number, y0: number, y1: number, gableAxis: "x" | "y") {
  const rise = (run: number) => riseOver(run, pitch);
  // A gable wall's top, along the wall: the underside of the roof, which is at the eaves height at the outer faces.
  const gable = (length: number, span: number, inset: number) => [
    { along: mm(0), up: rm(eavesHeight + rise(inset)) },
    { along: rm(length / 2), up: rm(eavesHeight + rise(span / 2)) },
    { along: rm(length), up: rm(eavesHeight + rise(inset)) },
  ];
  const t = wallT;
  const opts = { thickness: mm(t), justification: "left" as const };
  const eaves = { ...opts, height: mm(eavesHeight) };
  // The walls run counter-clockwise with the body to the left, so the outside is always the right face (as `rectWalls`).
  const xWallLength = x1 - x0;
  const yWallLength = y1 - y0 - 2 * t;
  const gx = (id: string, a: [number, number], b: [number, number]) =>
    wall(id, pt(rm(a[0]), rm(a[1])), pt(rm(b[0]), rm(b[1])), { ...opts, profile: gable(xWallLength, xWallLength, 0) });
  const gy = (id: string, a: [number, number], b: [number, number]) =>
    wall(id, pt(rm(a[0]), rm(a[1])), pt(rm(b[0]), rm(b[1])), { ...opts, profile: gable(yWallLength, y1 - y0, t) });
  const plain = (id: string, a: [number, number], b: [number, number]) =>
    wall(id, pt(rm(a[0]), rm(a[1])), pt(rm(b[0]), rm(b[1])), eaves);
  return {
    // Along x: low-y side, then high-y side. Along y: front (high x), then rear (low x).
    south: (gableAxis === "x" ? gx : plain)(`${prefix}-south`, [x0, y0], [x1, y0]),
    east: (gableAxis === "y" ? gy : plain)(`${prefix}-east`, [x1, y0 + t], [x1, y1 - t]),
    north: (gableAxis === "x" ? gx : plain)(`${prefix}-north`, [x1, y1], [x0, y1]),
    west: (gableAxis === "y" ? gy : plain)(`${prefix}-west`, [x0, y1 - t], [x0, y0 + t]),
  };
}

/** A house on the street behind Elmstead, as a model of its own. */
export function backStreetHouse(h: BackStreetHouse): BuildingModel {
  const { slug: n, plot } = h;
  const t = wallT;
  const endX = plot.startX + plot.length;
  // The main house: its front wall's outer face a front yard back from the street line, its party wall on the party line.
  const frontX = endX - frontYard;
  const rearX = frontX - h.mainDepth;
  const partyY = plot.highY;
  const endY = partyY - h.mainWidth;
  const main = box(`wall-${n}-main`, rearX, frontX, endY, partyY, "x");
  // The extension: behind the main house, against the party wall, its gable facing the rear.
  const extRearX = rearX - h.extDepth;
  const extEndY = partyY - h.extWidth;
  const ext = box(`wall-${n}-ext`, extRearX, rearX, extEndY, partyY, "y");

  // ── Roofs ────────────────────────────────────────────────────────────────────────────────────────────────────
  const slopeOf = (eaves: Parameters<typeof roofPlane>[2]["eaves"], outline: ReturnType<typeof pt>[], id: string) =>
    roofPlane(id, outline, { eaves, eavesHeight: mm(eavesHeight), pitch: deg(pitch), thickness: mm(roofT) });
  const ridgeX = (frontX + rearX) / 2;
  const mainRoof = roof(
    `roof-${n}-main`,
    [
      // The front slope's eaves run +y with the ridge to their left (-x); the rear slope's run -y with the ridge to their left (+x).
      slopeOf(
        { start: pt(rm(frontX), rm(endY)), end: pt(rm(frontX), rm(partyY)) },
        [pt(rm(ridgeX), rm(endY)), pt(rm(frontX), rm(endY)), pt(rm(frontX), rm(partyY)), pt(rm(ridgeX), rm(partyY))],
        `roof-${n}-front`,
      ),
      slopeOf(
        { start: pt(rm(rearX), rm(partyY)), end: pt(rm(rearX), rm(endY)) },
        [pt(rm(rearX), rm(endY)), pt(rm(ridgeX), rm(endY)), pt(rm(ridgeX), rm(partyY)), pt(rm(rearX), rm(partyY))],
        `roof-${n}-rear`,
      ),
    ],
    { name: "Main roof" },
  );
  // The extension's roof runs on under the main roof's rear slope until its ridge meets it: the main slope rises as fast as the
  // extension's does towards its ridge, so that is half the extension's width past the main rear wall.
  const extMeetX = rearX + h.extWidth / 2;
  const extMidY = (extEndY + partyY) / 2;
  const extRoof = roof(
    `roof-${n}-ext`,
    [
      slopeOf(
        { start: pt(rm(extRearX), rm(extEndY)), end: pt(rm(extMeetX), rm(extEndY)) },
        [
          pt(rm(extRearX), rm(extEndY)),
          pt(rm(extMeetX), rm(extEndY)),
          pt(rm(extMeetX), rm(extMidY)),
          pt(rm(extRearX), rm(extMidY)),
        ],
        `roof-${n}-ext-low`,
      ),
      slopeOf(
        { start: pt(rm(extMeetX), rm(partyY)), end: pt(rm(extRearX), rm(partyY)) },
        [
          pt(rm(extRearX), rm(extMidY)),
          pt(rm(extMeetX), rm(extMidY)),
          pt(rm(extMeetX), rm(partyY)),
          pt(rm(extRearX), rm(partyY)),
        ],
        `roof-${n}-ext-high`,
      ),
    ],
    { name: "Extension roof" },
  );

  // ── A plain door and windows (GUESS: positions and sizes) ────────────────────────────────────────────────────
  const centre = (w: Wall, width: number) => rm((Math.hypot(w.end.x - w.start.x, w.end.y - w.start.y) - width) / 2);
  const win = (id: string, w: Wall, offset: Mm, sill: number, width = 1000, height = 1300) =>
    window(`window-${n}-${id}`, w, offset, window1, { width: mm(width), height: mm(height), sillHeight: mm(sill) });
  const mainLength = h.mainWidth - 2 * t;
  const openings = [
    // The front: the door towards the end of the terrace, windows beside it and above.
    door(`door-${n}-front`, main.east, rm(mainLength * 0.2), door1, { width: mm(900), height: mm(2100) }),
    win("front-ground", main.east, rm(mainLength * 0.55), 900),
    win("front-first-1", main.east, rm(mainLength * 0.2), 3400),
    win("front-first-2", main.east, rm(mainLength * 0.6), 3400),
    // The extension's gable and the main rear wall beside it.
    win("ext-rear-ground", ext.west, centre(ext.west, 1000), 900),
    win("ext-rear-first", ext.west, centre(ext.west, 1000), 3400),
    ...(h.endOfTerrace
      ? [
          win("end-ground", main.south, rm((h.mainDepth - 1000) / 2), 900),
          win("end-first", main.south, rm((h.mainDepth - 1000) / 2), 3400),
        ]
      : []),
  ];

  // ── The ground: patio over the whole plot (owner), and the front yard paved to match ────────────────────────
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
    walls: [...Object.values(main), ext.south, ext.north, ext.west],
    openings,
    rooms: [],
    slabs: [ground],
    roofs: [mainRoof, extRoof],
  };
  return defineBuilding({
    project: { id: `project-${n}`, name: h.name },
    site: { id: `site-${n}`, name: `${h.name} site` },
    building: { id: `building-${n}`, name: h.name, groundLevel: streetFloor.elevation },
    components: { doors: [door1], windows: [window1] },
    storeys: [storey],
  });
}

/** The owner's figures for the street's first house: a 6 x 8 m main house and a 3 x 6.5 m extension (owner), on a 25.5 m plot. */
export const firstHouseSizes = { mainWidth: 6000, mainDepth: 8000, extWidth: 3000, extDepth: 6500, plotLength: 25500 };
