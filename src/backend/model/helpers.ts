/**
 * Authoring helpers for model files. These only build plain schema values; they hold no state.
 * Everything here is optional sugar: a model can always write the JSON shape out by hand.
 */
import {
  type ContextModel,
  SCHEMA_VERSION,
  type Beam,
  type BuildingModel,
  type Canopy,
  type Chimney,
  type Surround,
  type Door,
  type DoorComponent,
  type Dormer,
  type DormerRoof,
  type Downpipe,
  type Furnishing,
  type FurnishingKind,
  type Tree,
  type TreeForm,
  type Gutter,
  type Point,
  type Polygon,
  type Railing,
  type Recess,
  type Roof,
  type RoofPlane,
  type RoofWindow,
  type Reveal,
  type Room,
  type Slab,
  type Stair,
  type StairFlight,
  type StairLanding,
  type StairWinder,
  type StairSegment,
  type Storey,
  type Street,
  type Swing,
  type Truss,
  type Wall,
  type Window,
  type WindowComponent,
} from "../../shared/schema/schema.js";
import {
  compassSide,
  faceOffsets,
  wallDirection,
  wallLength as exactLength,
  type Compass,
} from "../../shared/geometry/wall.js";
import { add, deg, divRound, mm, sub, type Deg, type Mm } from "../../shared/schema/units.js";

export const pt = (x: Mm, y: Mm): Point => ({ x, y });

/**
 * Another model standing beside this one as grey context. `model` is its output name, such as
 * `sevenoaks`; its own plan origin stands at `at`, turned counter-clockwise by `rotation`
 * degrees, with its datum `elevation` above this model's. `group` is the set it is shown and hidden with in the
 * viewer, such as `Picton Road`.
 */
export const contextModel = (
  id: string,
  name: string,
  model: string,
  placement: {
    at: Point;
    rotation?: Deg;
    elevation?: Mm;
    fade?: { from: Point; to: Point; cutGround?: boolean };
    group?: string;
  },
): ContextModel => ({
  id,
  name,
  model,
  at: placement.at,
  rotation: placement.rotation ?? deg(0),
  ...(placement.elevation === undefined ? {} : { elevation: placement.elevation }),
  ...(placement.fade === undefined ? {} : { fade: placement.fade }),
  ...(placement.group === undefined ? {} : { group: placement.group }),
});

/**
 * A street name drawn on the road. `from` and `to` are the ends of the carriageway run where the
 * name is drawn; `bend`, when given, is the point it bends at (from → bend → to); `width` is the
 * kerb-to-kerb carriageway width.
 */
export const street = (id: string, name: string, from: Point, to: Point, width: Mm, bend?: Point): Street => ({
  id,
  name,
  from,
  to,
  ...(bend === undefined ? {} : { bend }),
  width,
});

/**
 * A wall's length from its start to its end, in whole mm rounded down, so an opening sized from it
 * fits. Exact for an axis-aligned wall.
 */
export const wallLength = (w: Wall): Mm => mm(Math.floor(exactLength(w)));

/** Midpoint of two plan coordinates, rounded to the nearest mm. */
export const mid = (a: Mm, b: Mm): Mm => divRound(add(a, b), 2);

/** Identity function that fills in schemaVersion and gives model files full type checking. */
export const defineBuilding = (b: Omit<BuildingModel, "schemaVersion">): BuildingModel => ({
  schemaVersion: SCHEMA_VERSION,
  ...b,
});

type WallOpts = Pick<Wall, "thickness"> &
  Partial<Pick<Wall, "height" | "profile" | "justification" | "name" | "covering" | "material">>;

export function wall(id: string, start: Point, end: Point, opts: WallOpts): Wall {
  return {
    id,
    ...(opts.name === undefined ? {} : { name: opts.name }),
    start,
    end,
    thickness: opts.thickness,
    ...(opts.height === undefined ? {} : { height: opts.height }),
    ...(opts.profile === undefined ? {} : { profile: opts.profile }),
    justification: opts.justification ?? "centre",
    ...(opts.material === undefined ? {} : { material: opts.material }),
    ...(opts.covering === undefined ? {} : { covering: opts.covering }),
  };
}

export interface RectWalls {
  south: Wall;
  east: Wall;
  north: Wall;
  west: Wall;
}

/**
 * Four external walls whose OUTER faces form the rectangle [x0, x0+width] × [y0, y0+depth].
 * Walls run counter-clockwise with the body to the left (inside). South and north walls run the
 * full width; east and west walls butt between them, so corners neither overlap nor leave gaps.
 */
export function rectWalls(
  idPrefix: string,
  origin: Point,
  width: Mm,
  depth: Mm,
  opts: Pick<Wall, "thickness" | "height"> & {
    /** Cover the outside of all four walls in this colour (`#rrggbb`), optionally this thick. */
    covering?: { colour: string; thickness?: Mm };
  },
): RectWalls {
  const { x: x0, y: y0 } = origin;
  const x1 = add(x0, width);
  const y1 = add(y0, depth);
  const t = opts.thickness;
  const { covering, ...rest } = opts;
  // Each wall runs with its body to the left, so the outside is always the right face.
  const o = {
    ...rest,
    justification: "left" as const,
    ...(covering ? { covering: { face: "right" as const, ...covering } } : {}),
  };
  return {
    south: wall(`${idPrefix}-south`, pt(x0, y0), pt(x1, y0), o),
    east: wall(`${idPrefix}-east`, pt(x1, add(y0, t)), pt(x1, sub(y1, t)), o),
    north: wall(`${idPrefix}-north`, pt(x1, y1), pt(x0, y1), o),
    west: wall(`${idPrefix}-west`, pt(x0, sub(y1, t)), pt(x0, add(y0, t)), o),
  };
}

/**
 * Coordinate of one face of an axis-aligned wall: the y of its north/south face for an east–west
 * wall, the x of its east/west face for a north–south wall. Throws for diagonal walls or a side
 * the wall does not have (e.g. the east face of an east–west wall).
 */
export function face(w: Wall, side: Compass): Mm {
  const d = wallDirection(w);
  const { left, right } = faceOffsets(w);
  const horizontal = d.y === 0 && d.x !== 0;
  const vertical = d.x === 0 && d.y !== 0;
  if (horizontal && (side === "north" || side === "south")) {
    // left normal of an eastward wall points north
    const ys = [w.start.y + d.x * left, w.start.y + d.x * right];
    return mm(side === "north" ? Math.max(...ys) : Math.min(...ys));
  }
  if (vertical && (side === "east" || side === "west")) {
    // left normal of a northward wall points west
    const xs = [w.start.x - d.y * left, w.start.x - d.y * right];
    return mm(side === "east" ? Math.max(...xs) : Math.min(...xs));
  }
  throw new Error(`face(${w.id}, ${side}): wall is not axis-aligned in a way that has a ${side} face`);
}

/**
 * Where one face of a wall, in any direction, crosses the line x = `at` (axis "x") or y = `at`
 * (axis "y"), rounded to the mm: the corner a room outline needs where it meets a diagonal wall.
 * `side` is the face to the left or right of the wall, looking from its start to its end. Throws if
 * the face runs along the line, so never crosses it.
 */
export function faceCrossing(w: Wall, side: "left" | "right", axis: "x" | "y", at: Mm): Point {
  const d = wallDirection(w);
  if (Math.abs(d[axis]) < 1e-9)
    throw new Error(`faceCrossing(${w.id}, ${side}, ${axis} = ${at}): the face runs along that line`);
  const offset = faceOffsets(w)[side];
  // A point on the face (offset along the left normal), then along the wall to the line.
  const o = { x: w.start.x - d.y * offset, y: w.start.y + d.x * offset };
  const t = (at - o[axis]) / d[axis];
  return pt(mm(Math.round(o.x + d.x * t)), mm(Math.round(o.y + d.y * t)));
}

/** Rectangular room between four plan coordinates (typically wall faces from `face()`). */
export function rectRoom(id: string, name: string, b: { west: Mm; east: Mm; south: Mm; north: Mm }): Room {
  return {
    id,
    name,
    outline: [pt(b.west, b.south), pt(b.east, b.south), pt(b.east, b.north), pt(b.west, b.north)],
  };
}

/**
 * offsetAlongWall for an opening of `width` centred on plan coordinate `at` — an x for east–west
 * walls, a y for north–south walls. Handles walls drawn in either direction.
 */
export function centredOn(w: Wall, at: Mm, width: Mm): Mm {
  return sub(distanceAlong(w, at, "centredOn"), divRound(width, 2));
}

/** Distance from an axis-aligned wall's start to plan coordinate `at`, whichever way the wall runs; `caller` names the helper in errors. */
function distanceAlong(w: Wall, at: Mm, caller: string): Mm {
  const d = wallDirection(w);
  const startCoord = d.y === 0 ? w.start.x : d.x === 0 ? w.start.y : undefined;
  if (startCoord === undefined) throw new Error(`${caller}(${w.id}): wall is not axis-aligned`);
  const along = (at - startCoord) * (d.y === 0 ? Math.sign(d.x) : Math.sign(d.y));
  if (along < 0 || along > exactLength(w)) throw new Error(`${caller}(${w.id}, ${at}): point is beyond the wall`);
  return mm(along);
}

/**
 * Distance along an axis-aligned wall from its start to plan coordinate `at`: an x for an east–west
 * wall, a y for a north–south wall. `centredOn` is this for the middle of an opening; this is for an
 * edge, such as where a recess begins. Handles walls drawn in either direction.
 */
export function alongWall(w: Wall, at: Mm): Mm {
  return distanceAlong(w, at, "alongWall");
}

type OpeningSize = Pick<Door, "width" | "height">;
type WindowSize = OpeningSize & Pick<Window, "sillHeight" | "externalSill" | "arch">;

/**
 * A blind recess, such as an alcove, in one face of an axis-aligned wall: `side` is the compass face
 * it is cut into, the one `face()` takes, and `depth` how far it goes in. The sill defaults to the
 * floor. Throws for a face the wall does not have, as `face()` does.
 */
export function recess(
  id: string,
  w: Wall,
  side: Compass,
  offsetAlongWall: Mm,
  size: Pick<Recess, "width" | "depth" | "height"> & Partial<Pick<Recess, "sillHeight" | "name">>,
): Recess {
  const faceSide = compassSide(w, side);
  if (faceSide === "diagonal")
    throw new Error(`recess(${id}): wall ${w.id} is not axis-aligned, so it has no ${side} face`);
  if (faceSide === "none") throw new Error(`recess(${id}): wall ${w.id} has no ${side} face`);
  return {
    id,
    ...(size.name === undefined ? {} : { name: size.name }),
    wallId: w.id,
    face: faceSide,
    offsetAlongWall,
    width: size.width,
    depth: size.depth,
    sillHeight: size.sillHeight ?? mm(0),
    height: size.height,
  };
}

/**
 * A flat hood on a wall's compass face, over a door or window: the board's run from
 * `offsetAlongWall`, its underside at `bottom`, standing `projection` out and `depth` deep. Optional
 * `corbels` carry it on two consoles. Works out the schema's left or right from the wall's
 * direction, as `recess()` does; stores no geometry (see src/shared/geometry/canopy.ts).
 */
export function canopy(
  id: string,
  w: Wall,
  side: Compass,
  offsetAlongWall: Mm,
  size: Pick<Canopy, "width" | "bottom" | "projection" | "depth"> & Partial<Pick<Canopy, "name" | "corbels">>,
): Canopy {
  const faceSide = compassSide(w, side);
  if (faceSide === "diagonal")
    throw new Error(`canopy(${id}): wall ${w.id} is not axis-aligned, so it has no ${side} face`);
  if (faceSide === "none") throw new Error(`canopy(${id}): wall ${w.id} has no ${side} face`);
  return {
    id,
    ...(size.name === undefined ? {} : { name: size.name }),
    wallId: w.id,
    face: faceSide,
    offsetAlongWall,
    width: size.width,
    bottom: size.bottom,
    projection: size.projection,
    depth: size.depth,
    ...(size.corbels === undefined ? {} : { corbels: size.corbels }),
  };
}

/**
 * A proud architrave band around a rectangle on a wall's compass face: the inner rectangle from
 * `offsetAlongWall` for `width`, from `sillHeight` (0 by default) up by `height`, the band
 * `bandWidth` wide standing `proud` out. A U at the floor, a ring above it. Works out the schema's
 * left or right from the wall's direction, as `recess()` does; stores no geometry (see
 * src/shared/geometry/surround.ts).
 */
export function surround(
  id: string,
  w: Wall,
  side: Compass,
  offsetAlongWall: Mm,
  size: Pick<Surround, "width" | "height" | "proud" | "bandWidth"> & Partial<Pick<Surround, "sillHeight" | "name">>,
): Surround {
  const faceSide = compassSide(w, side);
  if (faceSide === "diagonal")
    throw new Error(`surround(${id}): wall ${w.id} is not axis-aligned, so it has no ${side} face`);
  if (faceSide === "none") throw new Error(`surround(${id}): wall ${w.id} has no ${side} face`);
  return {
    id,
    ...(size.name === undefined ? {} : { name: size.name }),
    wallId: w.id,
    face: faceSide,
    offsetAlongWall,
    width: size.width,
    sillHeight: size.sillHeight ?? mm(0),
    height: size.height,
    proud: size.proud,
    bandWidth: size.bandWidth,
  };
}

/** A door design (see `components` in the schema), for `door()`, optionally with a frame. */
export const doorComponent = (
  id: string,
  name: string,
  detail: Omit<DoorComponent, "id" | "name"> = {},
): DoorComponent => ({ id, name, ...detail });
/** A window design (see `components` in the schema), for `window()`, optionally with glazing bars. */
export const windowComponent = (
  id: string,
  name: string,
  detail: Omit<WindowComponent, "id" | "name"> = {},
): WindowComponent => ({ id, name, ...detail });

/**
 * Which way a door swings, said in plan terms: the side of its wall it `opensInto` and the end of the
 * opening it is hinged at (`hingeAt`), as compass words, so it does not depend on which way the wall
 * was drawn. On a diagonal wall, or to say it relative to the wall, `opensInto` takes `left`/`right`
 * and `hingeAt` takes `start`/`end` (looking from the wall's start towards its end), as the schema's
 * `Swing` does.
 */
export interface SwingDirection {
  opensInto: Compass | Swing["side"];
  hingeAt: Compass | Swing["hinge"];
}

const COMPASS_VECTORS: Record<Compass, { x: number; y: number }> = {
  north: { x: 0, y: 1 },
  south: { x: 0, y: -1 },
  east: { x: 1, y: 0 },
  west: { x: -1, y: 0 },
};
const isRelativeSide = (s: Compass | "left" | "right"): s is "left" | "right" => s === "left" || s === "right";

/** A compass face of a wall as the schema's left or right; `who` names the caller in errors. */
function sideOf(w: Wall, face: Compass | "left" | "right", who: string): "left" | "right" {
  if (isRelativeSide(face)) return face;
  const side = compassSide(w, face);
  if (side === "diagonal") throw new Error(`${who}: wall ${w.id} is not axis-aligned, so it has no ${face} side`);
  if (side === "none") throw new Error(`${who}: wall ${w.id} runs along ${face}, so it has no ${face} face`);
  return side;
}

/** A compass end of an opening along its wall as the schema's start or end; `who` names the caller in errors. */
function endOf(w: Wall, end: Compass | "start" | "end", who: string): "start" | "end" {
  if (end === "start" || end === "end") return end;
  const d = wallDirection(w);
  if (d.x !== 0 && d.y !== 0) throw new Error(`${who}: wall ${w.id} is not axis-aligned, so it has no ${end} end`);
  const along = d.x * COMPASS_VECTORS[end].x + d.y * COMPASS_VECTORS[end].y;
  if (along === 0) throw new Error(`${who}: wall ${w.id} runs across ${end}, so it has no ${end} end`);
  return along > 0 ? "end" : "start";
}

/**
 * The schema's `Swing` for a door on `w` that opens into a compass side of it and is hinged at a
 * compass end, e.g. `swing(wall, { opensInto: "south", hingeAt: "west" })`. Throws for compass words
 * on a diagonal wall, a side the wall runs along or an end it runs across. `door()` takes the same
 * form directly; this is for a door written out by hand or by spread.
 */
export function swing(w: Wall, direction: SwingDirection, who = `swing(${w.id})`): Swing {
  return { hinge: endOf(w, direction.hingeAt, who), side: sideOf(w, direction.opensInto, who) };
}

/** Where a door's leaf stands across its wall, with its `face` as a compass side of the wall or the schema's left or right. */
export type LeafAtDirection = { face: Compass | "left" | "right"; setback?: Mm };

/**
 * The schema's `leafAt` for a door on `w`, its leaf against a compass face of the wall, e.g.
 * `leafAt(wall, { face: "south" })` or `leafAt(wall, { face: "north", setback: mm(50) })`. Throws for
 * a compass face on a diagonal wall, or one the wall runs along; give `left` or `right` there.
 */
export function leafAt(w: Wall, direction: LeafAtDirection, who = `leafAt(${w.id})`): NonNullable<Door["leafAt"]> {
  return {
    face: sideOf(w, direction.face, who),
    ...(direction.setback !== undefined ? { setback: direction.setback } : {}),
  };
}

const resolveSwing = (id: string, w: Wall, s: Swing | SwingDirection): Swing =>
  "side" in s ? s : swing(w, s, `door(${id})`);

/** A window's reveal, with its `face` as a compass side of the wall or the schema's left or right. */
export type RevealDirection = Omit<Reveal, "face"> & { face: Compass | Reveal["face"] };

/**
 * A door, with `sillHeight` 0: `door(id, wall, offset, component, size, swing?)`, linked to the
 * component, or `door(id, wall, offset, size, swing?)` without one. The swing is either
 * `{ opensInto, hingeAt }` in compass words (see `SwingDirection`) or the schema's `{ hinge, side }`.
 */
export function door(
  id: string,
  w: Wall,
  offsetAlongWall: Mm,
  component: DoorComponent,
  size: OpeningSize,
  swing?: Swing | SwingDirection,
): Door;
export function door(id: string, w: Wall, offsetAlongWall: Mm, size: OpeningSize, swing?: Swing | SwingDirection): Door;
export function door(
  id: string,
  w: Wall,
  offsetAlongWall: Mm,
  a: DoorComponent | OpeningSize,
  b?: OpeningSize | Swing | SwingDirection,
  c?: Swing | SwingDirection,
): Door {
  const [component, size, given] =
    "id" in a ? [a, b as OpeningSize, c] : [undefined, a, b as Swing | SwingDirection | undefined];
  const swing = given ? resolveSwing(id, w, given) : undefined;
  return {
    kind: "door",
    id,
    wallId: w.id,
    offsetAlongWall,
    ...(component ? { componentId: component.id } : {}),
    width: size.width,
    height: size.height,
    sillHeight: mm(0),
    ...(swing ? { swing } : {}),
  };
}

/**
 * A doorway: a wall opening with no door leaf, frame or swing. It starts at the floor unless the size
 * gives a `sillHeight`, so a hole through a parapet is a doorway with a raised sill.
 */
export function doorway(id: string, w: Wall, offsetAlongWall: Mm, size: OpeningSize & { sillHeight?: Mm }): Door {
  return {
    kind: "door",
    id,
    wallId: w.id,
    offsetAlongWall,
    width: size.width,
    height: size.height,
    sillHeight: size.sillHeight ?? mm(0),
    doorway: true,
  };
}

/**
 * A window: `window(id, wall, offset, component, { width, height, sillHeight })`, linked to the
 * component, or `window(id, wall, offset, { width, height, sillHeight })` without one. A last
 * `reveal` splays its jambs towards its `face`: a compass side of the wall, or the schema's left or
 * right. `externalSill: false` in the size drops the default external sill.
 */
export function window(
  id: string,
  w: Wall,
  offsetAlongWall: Mm,
  component: WindowComponent,
  size: WindowSize,
  reveal?: RevealDirection,
): Window;
export function window(id: string, w: Wall, offsetAlongWall: Mm, size: WindowSize, reveal?: RevealDirection): Window;
export function window(
  id: string,
  w: Wall,
  offsetAlongWall: Mm,
  a: WindowComponent | WindowSize,
  b?: WindowSize | RevealDirection,
  c?: RevealDirection,
): Window {
  const [component, size, given] =
    "id" in a ? [a, b as WindowSize, c] : [undefined, a, b as RevealDirection | undefined];
  const reveal: Reveal | undefined = given && { ...given, face: sideOf(w, given.face, `window(${id})`) };
  return {
    kind: "window",
    id,
    wallId: w.id,
    offsetAlongWall,
    ...(component ? { componentId: component.id } : {}),
    width: size.width,
    height: size.height,
    sillHeight: size.sillHeight,
    ...(size.externalSill === undefined ? {} : { externalSill: size.externalSill }),
    ...(size.arch === undefined ? {} : { arch: size.arch }),
    ...(reveal ? { reveal } : {}),
  };
}

/** A straight run of steps, for `stair()`. Levels are derived, so only the plan geometry is given. */
export const stairFlight = (
  id: string,
  start: Point,
  end: Point,
  opts: Pick<StairFlight, "width" | "risers"> & Partial<Pick<StairFlight, "solid">>,
): StairFlight => ({
  kind: "flight",
  id,
  start,
  end,
  width: opts.width,
  risers: opts.risers,
  ...(opts.solid === undefined ? {} : { solid: opts.solid }),
});

/** A flat platform between flights, or a stair's top landing, for `stair()`. Its level follows from the flights below it. */
export const stairLanding = (id: string, outline: Polygon, opts: Pick<StairLanding, "thickness">): StairLanding => ({
  kind: "landing",
  id,
  outline,
  thickness: opts.thickness,
});

/**
 * A fan of winder treads turning about `pivot`, for `stair()`: the winder's plan `outline`, its
 * `pivot` and `entry` (both points of the outline, beside each other) and its `risers`. Recorded as
 * given: the fan lines, treads and levels are derived, and the checks report a pivot or entry that
 * is not on the outline.
 */
export const stairWinder = (
  id: string,
  outline: Polygon,
  opts: Pick<StairWinder, "pivot" | "entry" | "risers">,
): StairWinder => ({
  kind: "winder",
  id,
  outline,
  pivot: opts.pivot,
  entry: opts.entry,
  risers: opts.risers,
});

/**
 * A stair climbing from its containing storey to `toStorey` (the storey or its id), with `segments`
 * in bottom-to-top order. Holds no elevations, riser height or going: the rise comes from the two
 * storeys and the levels from the flights' riser counts (see src/shared/geometry/stair.ts).
 */
export const stair = (
  id: string,
  toStorey: Storey | string,
  segments: StairSegment[],
  opts: Pick<Stair, "name"> = {},
): Stair => ({
  id,
  ...(opts.name === undefined ? {} : { name: opts.name }),
  toStoreyId: typeof toStorey === "string" ? toStorey : toStorey.id,
  segments,
});

export type SlabOpts = Pick<Slab, "thickness"> & Partial<Pick<Slab, "elevationOffset" | "name" | "material">>;

/**
 * A floor slab over `outline`, its top `elevationOffset` above the storey floor (0 unless given) and
 * `thickness` deep below that. `material: "ground"` draws it as an external ground surface,
 * `material: "paving"` a paved one and `material: "grass"` a grassed one.
 */
export const slab = (id: string, outline: Polygon, opts: SlabOpts): Slab => ({
  id,
  ...(opts.name === undefined ? {} : { name: opts.name }),
  outline,
  thickness: opts.thickness,
  elevationOffset: opts.elevationOffset ?? mm(0),
  ...(opts.material === undefined ? {} : { material: opts.material }),
});

export type RailingOpts = Pick<Railing, "height"> & Partial<Pick<Railing, "startBase" | "endBase" | "mounting">>;

/**
 * A straight railing run. `height` is to the top of the rail above the walking surface;
 * `startBase`/`endBase` are that surface at each end. Bases are recorded exactly as given and both
 * are omitted when neither is given; an omitted base means 0 (see the schema). `mounting` is
 * recorded as given and omitted otherwise, when it is free-standing.
 */
export const railing = (id: string, start: Point, end: Point, opts: RailingOpts): Railing => ({
  id,
  start,
  end,
  height: opts.height,
  ...(opts.startBase === undefined ? {} : { startBase: opts.startBase }),
  ...(opts.endBase === undefined ? {} : { endBase: opts.endBase }),
  ...(opts.mounting === undefined ? {} : { mounting: opts.mounting }),
});

export type BeamOpts = Pick<Beam, "startTop" | "endTop" | "width" | "depth"> & Pick<Beam, "name">;

/**
 * A straight structural member from `start` to `end` in plan. `startTop` and `endTop` are its top
 * face's heights above the floor; `width` is horizontal across the run and `depth` is square to the
 * top face. Computes no geometry (see src/shared/geometry/beam.ts).
 */
export const beam = (id: string, start: Point, end: Point, opts: BeamOpts): Beam => ({
  id,
  ...(opts.name === undefined ? {} : { name: opts.name }),
  start,
  end,
  startTop: opts.startTop,
  endTop: opts.endTop,
  width: opts.width,
  depth: opts.depth,
});

export type TrussOpts = Pick<Truss, "baseTop" | "apexTop" | "collarTop" | "width" | "depth"> & Pick<Truss, "name">;

/**
 * An A-shaped collar truss with feet at `start` and `end` and its chords meeting at `apex`, all
 * collinear in plan. The chords' top faces run from `baseTop` to `apexTop`, and the collar's top
 * face is at `collarTop`. Computes no parts (see src/shared/geometry/truss.ts).
 */
export const truss = (id: string, start: Point, end: Point, apex: Point, opts: TrussOpts): Truss => ({
  id,
  ...(opts.name === undefined ? {} : { name: opts.name }),
  start,
  end,
  apex,
  baseTop: opts.baseTop,
  apexTop: opts.apexTop,
  collarTop: opts.collarTop,
  width: opts.width,
  depth: opts.depth,
});

export type GutterOpts = Pick<Gutter, "startBase" | "endBase" | "width" | "depth" | "thickness"> &
  Pick<Gutter, "name" | "outletId">;

/**
 * An open gutter from `start` to `end` in plan, draining to `end`. `startBase` and `endBase` are its
 * outside underside's heights above the floor, so the difference is the fall. `outletId` names the
 * doorway it drains through. Computes no geometry (see src/shared/geometry/gutter.ts).
 */
export const gutter = (id: string, start: Point, end: Point, opts: GutterOpts): Gutter => ({
  id,
  ...(opts.name === undefined ? {} : { name: opts.name }),
  start,
  end,
  startBase: opts.startBase,
  endBase: opts.endBase,
  width: opts.width,
  depth: opts.depth,
  thickness: opts.thickness,
  ...(opts.outletId === undefined ? {} : { outletId: opts.outletId }),
});

export type DownpipeOpts = Pick<Downpipe, "top" | "bottom" | "diameter" | "thickness"> &
  Pick<Downpipe, "name" | "outletId">;

/**
 * A vertical round downpipe at `at`, from `bottom` up to `top` above this storey's floor (either may
 * lie beyond the storey). `outletId` names the doorway it collects from. Computes no geometry (see
 * src/shared/geometry/downpipe.ts).
 */
export const downpipe = (id: string, at: Point, opts: DownpipeOpts): Downpipe => ({
  id,
  ...(opts.name === undefined ? {} : { name: opts.name }),
  at,
  top: opts.top,
  bottom: opts.bottom,
  diameter: opts.diameter,
  thickness: opts.thickness,
  ...(opts.outletId === undefined ? {} : { outletId: opts.outletId }),
});

export type ChimneyOpts = Pick<Chimney, "thickness" | "bottom" | "top" | "justification"> &
  Partial<Pick<Chimney, "cap" | "pots">> &
  Pick<Chimney, "name">;

/**
 * A rectangular chimney stack running from `start` to `end` in plan, `thickness` across that run on
 * the `justification` side, from `bottom` up to `top` above this storey's floor (either may lie
 * beyond the storey), with an optional `cap` on the top and optional `pots` rising from it. Computes
 * no geometry (see src/shared/geometry/chimney.ts).
 */
export const chimney = (id: string, start: Point, end: Point, opts: ChimneyOpts): Chimney => ({
  id,
  ...(opts.name === undefined ? {} : { name: opts.name }),
  start,
  end,
  thickness: opts.thickness,
  bottom: opts.bottom,
  top: opts.top,
  justification: opts.justification,
  ...(opts.cap === undefined ? {} : { cap: opts.cap }),
  ...(opts.pots === undefined ? {} : { pots: opts.pots }),
});

export type FurnishingOpts = Partial<
  Pick<Furnishing, "name" | "rotation" | "elevationOffset" | "width" | "depth" | "height">
>;

/**
 * A piece of furniture or a sanitary fitting, centred on `at`. Options are recorded exactly as
 * given and the rest omitted; an omitted size is the kind's default, an omitted rotation is 0 and an
 * omitted `elevationOffset` stands the base on the floor (see the schema).
 */
export const furnishing = (id: string, kind: FurnishingKind, at: Point, opts: FurnishingOpts = {}): Furnishing => ({
  id,
  kind,
  at,
  ...Object.fromEntries(Object.entries(opts).filter(([, value]) => value !== undefined)),
});

export type TreeOpts = Pick<Tree, "name" | "elevationOffset">;

/** A tree (proof of concept): its crown `form`, centre `at`, and the trunk's and crown's sizes. */
export const tree = (
  id: string,
  form: TreeForm,
  at: Point,
  size: Pick<Tree, "trunkDiameter" | "trunkHeight" | "height" | "canopyDiameter">,
  opts: TreeOpts = {},
): Tree => ({
  id,
  form,
  at,
  ...size,
  ...Object.fromEntries(Object.entries(opts).filter(([, value]) => value !== undefined)),
});

export type RoofPlaneOpts = Pick<RoofPlane, "eaves" | "eavesHeight" | "pitch" | "thickness">;

/**
 * One sloping plane of a roof. Its UNDERSIDE is the datum: at `eavesHeight` above the storey floor
 * along the `eaves` line, rising at `pitch` to the line's left (looking from `eaves.start` towards
 * `eaves.end`). `thickness` is square to the slope. Computes no heights (see src/shared/geometry/roof.ts).
 */
export const roofPlane = (id: string, outline: Polygon, opts: RoofPlaneOpts): RoofPlane => ({
  id,
  outline,
  eaves: opts.eaves,
  eavesHeight: opts.eavesHeight,
  pitch: opts.pitch,
  thickness: opts.thickness,
});

/** A roof of one or more planes, meeting at ridges and hips along shared outline edges. */
export const roof = (id: string, planes: RoofPlane[], opts: { name?: string } = {}): Roof => ({
  id,
  ...(opts.name === undefined ? {} : { name: opts.name }),
  planes,
});

/**
 * A roof window in `plane`, such as a Velux: placed and sized on the slope in the plane's frame,
 * `alongEaves` from the eaves line's start and `upSlope` from the eaves line, both measured on the
 * slope, so a catalogue size goes in as it is. `component` is its window design, or `undefined`.
 * Computes no heights or plan positions (see src/shared/geometry/roof.ts).
 */
export const roofWindow = (
  id: string,
  plane: RoofPlane,
  offset: { alongEaves: Mm; upSlope: Mm },
  component: WindowComponent | undefined,
  size: { width: Mm; height: Mm },
  opts: { name?: string } = {},
): RoofWindow => ({
  kind: "roofWindow",
  id,
  ...(opts.name === undefined ? {} : { name: opts.name }),
  roofPlaneId: plane.id,
  ...(component ? { componentId: component.id } : {}),
  offsetAlongEaves: offset.alongEaves,
  offsetUpSlope: offset.upSlope,
  width: size.width,
  height: size.height,
});

export interface DormerSize {
  /** Outside width across the eaves. */
  width: Mm;
  /** The opening's depth measured on the slope, front wall to back wall. */
  depth: Mm;
  /** The front eave above the host plane's top surface at the front face. */
  frontHeight: Mm;
  /** Horizontal plan thickness of the front, back and cheek walls. */
  wallThickness: Mm;
  /** The dormer roof's thickness, square to its slope. */
  roofThickness: Mm;
}

export interface DormerWindowOpts {
  width: Mm;
  height: Mm;
  sillHeight: Mm;
  /** `false` drops the default external sill. */
  externalSill?: boolean;
  /** The window design, or undefined. */
  component?: WindowComponent;
}

/**
 * A dormer on `plane`, placed and sized in the plane's frame: `alongEaves` from the eaves line's
 * `start` and `upSlope` up the slope to the front wall's outer face, both measured on the slope,
 * then `width` across the eaves and `depth` on the slope to the back wall. `roof` is a shed or
 * gabled roof and `window` its centred front window. Computes no heights or parts (see
 * src/shared/geometry/dormer.ts).
 */
export const dormer = (
  id: string,
  plane: RoofPlane,
  offset: { alongEaves: Mm; upSlope: Mm },
  size: DormerSize,
  roof: DormerRoof,
  window: DormerWindowOpts,
  opts: { name?: string } = {},
): Dormer => ({
  id,
  ...(opts.name === undefined ? {} : { name: opts.name }),
  roofPlaneId: plane.id,
  offsetAlongEaves: offset.alongEaves,
  offsetUpSlope: offset.upSlope,
  width: size.width,
  depth: size.depth,
  frontHeight: size.frontHeight,
  wallThickness: size.wallThickness,
  roofThickness: size.roofThickness,
  roof,
  window: {
    ...(window.component ? { componentId: window.component.id } : {}),
    width: window.width,
    height: window.height,
    sillHeight: window.sillHeight,
    ...(window.externalSill === undefined ? {} : { externalSill: window.externalSill }),
  },
});
