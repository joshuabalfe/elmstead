import { z } from "zod";
import { DegSchema, degBetween, degFrom, MmSchema, NonNegativeMmSchema, PositiveMmSchema } from "./units.js";

/**
 * The building JSON contract. Keep this deliberately small: add element types only when asked.
 * Structural validation lives here; cross-element rules (ids, opening fit, ...) live in src/checks/.
 */

export const SCHEMA_VERSION = 1;

export const IdSchema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "ids are lower-case kebab-case, e.g. wall-north-1");

export const PointSchema = z.strictObject({ x: MmSchema, y: MmSchema }).meta({ id: "Point" });

/** Open polygon (first point is not repeated), plan coordinates in mm. */
export const PolygonSchema = z.array(PointSchema).min(3);

/** A point on a wall's pitched top edge: distance along the wall and height up, in mm. `up` may be 0
 * where the top edge meets the floor (a gable running right down to the floor). */
const WallProfilePointSchema = z.strictObject({ along: NonNegativeMmSchema, up: NonNegativeMmSchema });

/** A wall's top edge from its start to its end: at least two points, `along` strictly increasing,
 * rising above the floor somewhere so the wall has a body. */
const WallProfileSchema = z
  .array(WallProfilePointSchema)
  .min(2)
  .refine(
    (pts) => pts.every((p, i) => i === 0 || p.along > pts[i - 1]!.along),
    "profile along must strictly increase from the wall's start to its end",
  )
  .refine((pts) => pts.some((p) => p.up > 0), "profile must rise above the floor somewhere");

/** The default thickness of a wall's covering, in mm. */
export const COVERING_THICKNESS = 15;

/**
 * A finish on one face of a wall, written to the IFC as an IfcCovering (cladding) lying outside the
 * face: a render, a paint, a cladding. `face` is the outward side, looking from the wall's start
 * towards its end. Presentation only: the wall itself is unchanged.
 */
export const CoveringSchema = z
  .strictObject({
    face: z.enum(["left", "right"]),
    /** The covering's colour, `#rrggbb`. */
    colour: z.string().regex(/^#[0-9a-fA-F]{6}$/, "a covering's colour is #rrggbb"),
    /** How thick the covering is. Defaults to 15 mm. */
    thickness: PositiveMmSchema.optional(),
  })
  .meta({ id: "Covering" });

export const WallSchema = z
  .strictObject({
    id: IdSchema,
    name: z.string().optional(),
    start: PointSchema,
    end: PointSchema,
    thickness: PositiveMmSchema,
    /** Flat top height. Mutually exclusive with `profile`. */
    height: PositiveMmSchema.optional(),
    /** Pitched top edge from start to end. Mutually exclusive with `height`. */
    profile: WallProfileSchema.optional(),
    /** Where the body sits relative to the start→end line, looking from start towards end. */
    justification: z.enum(["centre", "left", "right"]),
    /** The wall's substance, shown as its own colour and pattern. Unset stays the generic wall colour. */
    material: z.enum(["stone", "brick", "timber"]).optional(),
    /** A finish on one face of the wall, drawn as a covering outside it. */
    covering: CoveringSchema.optional(),
  })
  // The exactly-one-of rule is a zod refine, so it is enforced on parse but not carried into the
  // exported JSON Schema (refinements have no JSON Schema equivalent); the zod schema is authoritative.
  .refine((w) => (w.height === undefined) !== (w.profile === undefined), "a wall has exactly one of height or profile")
  .meta({ id: "Wall" });

export const SwingSchema = z
  .strictObject({
    /** Which end of the opening (nearest the wall start, or the wall end) the hinge is on. */
    hinge: z.enum(["start", "end"]),
    /** Which side of the wall the door opens towards, looking from wall start towards wall end. */
    side: z.enum(["left", "right"]),
  })
  .meta({ id: "Swing" });

const openingBase = {
  id: IdSchema,
  name: z.string().optional(),
  wallId: IdSchema,
  /** The door or window component (in `components`) this opening is one of: its design, not its size. */
  componentId: IdSchema.optional(),
  /** Distance along the wall from its start to the opening's near edge. */
  offsetAlongWall: NonNegativeMmSchema,
  width: PositiveMmSchema,
  height: PositiveMmSchema,
  sillHeight: NonNegativeMmSchema,
};

export const DoorSchema = z
  .strictObject({
    kind: z.literal("door"),
    ...openingBase,
    /** Defaults to { hinge: "start", side: "left" }. */
    swing: SwingSchema.optional(),
    /** A doorway: the opening only, with no door leaf, frame or swing. */
    doorway: z.boolean().optional(),
    /** A sliding leaf: tracks, no swing arc on the plan, a sliding IFC operation. No swing, not a doorway. */
    sliding: z.boolean().optional(),
    /**
     * A roller shutter: a slatted curtain that rolls up into the head, a curtain line with no swing
     * arc on the plan, the ROLLINGUP IFC operation. No swing, not a doorway, not sliding.
     */
    rolling: z.boolean().optional(),
    /**
     * Where the door's leaf stands across its wall: its 70 mm body (frame and leaf) against the
     * wall's `face`, `setback` (default 0) back from it into the wall, such as a door set flush with
     * the face it opens towards or a roller shutter fitted behind the opening. Unset, the leaf is
     * centred in the wall. A doorway has no leaf to place.
     */
    leafAt: z.strictObject({ face: z.enum(["left", "right"]), setback: NonNegativeMmSchema.optional() }).optional(),
  })
  .refine((d) => !d.sliding || (!d.swing && !d.doorway), {
    message: "a sliding door has no swing and is not a doorway",
    path: ["sliding"],
  })
  .refine((d) => !d.rolling || (!d.swing && !d.doorway && !d.sliding), {
    message: "a rolling door has no swing, is not a doorway and does not slide",
    path: ["rolling"],
  })
  .refine((d) => !d.leafAt || !d.doorway, {
    message: "a doorway has no leaf to place with leafAt",
    path: ["leafAt"],
  })
  .meta({ id: "Door" });

/**
 * Both jambs splayed `angle` degrees off square, from the middle of the wall to `face` (looking from
 * wall start towards wall end). The head, sill and the other half of the reveal stay square.
 */
export const RevealSchema = z
  .strictObject({
    face: z.enum(["left", "right"]),
    angle: degBetween(0, 90),
  })
  .meta({ id: "Reveal" });

/**
 * A circular arched head: the top `rise` of the window's height, spanning its width, springing at
 * `height - rise`. `rise` is at most half the width (a semicircle); that cross-field rule is a
 * WindowSchema refinement, not carried into the exported JSON Schema.
 */
export const ArchSchema = z
  .strictObject({
    /** Height of the arch above the springing line, more than 0 and at most half the width. */
    rise: PositiveMmSchema,
  })
  .meta({ id: "Arch" });

export const WindowSchema = z
  .strictObject({
    kind: z.literal("window"),
    ...openingBase,
    /** Splayed jambs. `width` stays the width in the middle of the wall, where the frame sits. */
    reveal: RevealSchema.optional(),
    /** An external sill board on the outside face. On unless `false`. */
    externalSill: z.boolean().optional(),
    /** A circular arched head over the top `rise` of the height. Excludes a reveal. */
    arch: ArchSchema.optional(),
  })
  // Cross-field rules need the window's width, so they live here, not on ArchSchema. Enforced on
  // parse but not carried into the exported JSON Schema (the zod schema is authoritative).
  .refine((w) => !w.arch || w.arch.rise <= w.width / 2, {
    message: "an arch's rise is at most half the window's width",
    path: ["arch", "rise"],
  })
  .refine((w) => !(w.arch && w.reveal), {
    message: "an arched head excludes a splayed reveal",
    path: ["arch"],
  })
  .meta({ id: "Window" });

/**
 * A blind pocket cut into one face of a wall, with no filling: an alcove, a niche. It is placed like
 * an opening, along its wall from the wall's start, and goes `depth` into the wall from `face`
 * (looking from the wall's start towards its end). It never goes right through: `depth` is less than
 * the wall's thickness (a check), because a hole through a wall is an opening.
 */
export const RecessSchema = z
  .strictObject({
    id: IdSchema,
    name: z.string().optional(),
    wallId: IdSchema,
    face: z.enum(["left", "right"]),
    /** Distance along the wall from its start to the recess's near edge. */
    offsetAlongWall: NonNegativeMmSchema,
    width: PositiveMmSchema,
    /** How far the recess goes into the wall from its face. */
    depth: PositiveMmSchema,
    sillHeight: NonNegativeMmSchema,
    height: PositiveMmSchema,
  })
  .meta({ id: "Recess" });

/**
 * A window in a roof plane, such as a Velux, placed and sized on the slope in the plane's frame
 * (src/shared/geometry/roof.ts): X along the eaves from `start`, Y up the slope from the eaves line,
 * both measured on the slope, so a catalogue size goes in as it is. Heights and the plan footprint
 * are derived from the plane, never stored.
 */
export const RoofWindowSchema = z
  .strictObject({
    kind: z.literal("roofWindow"),
    id: IdSchema,
    name: z.string().optional(),
    /** The roof plane (an id in a roof's `planes` on this storey) the window sits in. */
    roofPlaneId: IdSchema,
    /** The window component (in `components.windows`) this roof window is one of. */
    componentId: IdSchema.optional(),
    /** From the eaves line's `start`, along the eaves, to the window's near edge. */
    offsetAlongEaves: NonNegativeMmSchema,
    /** From the eaves line, up the slope and measured on it, to the window's bottom edge. */
    offsetUpSlope: NonNegativeMmSchema,
    /** Along the eaves. */
    width: PositiveMmSchema,
    /** Up the slope, measured on it. */
    height: PositiveMmSchema,
  })
  .meta({ id: "RoofWindow" });

export const OpeningSchema = z.discriminatedUnion("kind", [DoorSchema, WindowSchema, RoofWindowSchema]);

export const SlabSchema = z
  .strictObject({
    id: IdSchema,
    name: z.string().optional(),
    outline: PolygonSchema,
    thickness: PositiveMmSchema,
    /** Top of slab relative to the storey elevation. The slab extends downwards from here. */
    elevationOffset: MmSchema,
    /** Surface presentation only; `ground` renders an external ground slab, `paving` a paved surface, `grass` a lawn and `soil` bare earth. Defaults to `concrete`. */
    material: z.enum(["concrete", "ground", "paving", "grass", "soil"]).optional(),
  })
  .meta({ id: "Slab" });

export const RoomSchema = z
  .strictObject({
    id: IdSchema,
    name: z.string().min(1),
    outline: PolygonSchema,
    /** The part of the room the plan's dimensions measure, when that is not the whole room. Defaults to `outline`. */
    dimensionOutline: PolygonSchema.optional(),
  })
  .meta({ id: "Room" });

/**
 * One straight run of steps. `start` and `end` are plan coordinates; the levels, the riser height
 * and the going are derived from the two storeys and the segment order, never stored.
 */
export const StairFlightSchema = z
  .strictObject({
    kind: z.literal("flight"),
    id: IdSchema,
    start: PointSchema,
    end: PointSchema,
    width: PositiveMmSchema,
    /** Risers climbed. The top one lands on the next landing or storey, so treads are risers - 1. */
    risers: z.number().int().min(2),
    /** Fill under the treads down to the flight's base, as masonry steps are. Omitted, a flight is a hollow waist. */
    solid: z.boolean().optional(),
  })
  .meta({ id: "StairFlight" });

/** A flat platform between flights. Its level follows from the flights below it. */
export const StairLandingSchema = z
  .strictObject({
    kind: z.literal("landing"),
    id: IdSchema,
    outline: PolygonSchema,
    /** The landing extends downwards from its level. */
    thickness: PositiveMmSchema,
  })
  .meta({ id: "StairLanding" });

/**
 * A fan of winder treads turning about a newel. `outline` is its plan block, a convex polygon, and
 * `pivot` one of its points: the treads fan out from it in equal angles. `entry` is the outline point
 * beside the pivot where the walker steps on, and the other point beside the pivot is the exit. Fan
 * lines, treads and levels are derived, never stored. A winder may open a stair (its first segment)
 * or close it (its last segment); a closing winder's treads start at the level the flight before it
 * arrives at.
 */
export const StairWinderSchema = z
  .strictObject({
    kind: z.literal("winder"),
    id: IdSchema,
    outline: PolygonSchema,
    pivot: PointSchema,
    entry: PointSchema,
    /** Risers climbed, which is also the number of treads: one in each sector of the fan. */
    risers: z.number().int().min(2),
  })
  .meta({ id: "StairWinder" });

export const StairSegmentSchema = z.discriminatedUnion("kind", [
  StairFlightSchema,
  StairLandingSchema,
  StairWinderSchema,
]);

/**
 * A storey element climbing to another storey: segments in bottom-to-top order, starting with a
 * flight or a winder. The bottom is the containing storey's elevation and the top is `toStoreyId`'s.
 * A stair ends with a flight, a winder, or with a top landing one riser below the storey above.
 */
export const StairSchema = z
  .strictObject({
    id: IdSchema,
    name: z.string().optional(),
    toStoreyId: IdSchema,
    segments: z.array(StairSegmentSchema).min(1),
  })
  .meta({ id: "Stair" });

/**
 * A straight guard rail or handrail. `start`→`end` is its plan run. `height` is the height of
 * the top of the rail above the walking surface; `startBase` and `endBase` are that surface at
 * each end, relative to the storey floor, and an omitted base is 0. Equal effective bases make a
 * level guard, different effective bases a sloped handrail. `mounting` is `free-standing` when
 * omitted; a `wall`-mounted railing has no posts.
 */
export const RailingSchema = z
  .strictObject({
    id: IdSchema,
    name: z.string().optional(),
    start: PointSchema,
    end: PointSchema,
    height: PositiveMmSchema,
    startBase: NonNegativeMmSchema.optional(),
    endBase: NonNegativeMmSchema.optional(),
    mounting: z.enum(["free-standing", "wall"]).optional(),
  })
  .meta({ id: "Railing" });

/**
 * A straight structural member at any angle. `start`→`end` is its plan run; `startTop` and `endTop`
 * are the top face's heights at each end, relative to the storey floor. `width` is horizontal across
 * the run and `depth` is square to the top face. The ends are plumb, so the top face covers the whole
 * plan run. Every other dimension is derived, never stored.
 */
export const BeamSchema = z
  .strictObject({
    id: IdSchema,
    name: z.string().optional(),
    start: PointSchema,
    end: PointSchema,
    /** The top face at `start`, relative to the storey floor. */
    startTop: MmSchema,
    /** The top face at `end`, relative to the storey floor. */
    endTop: MmSchema,
    /** Horizontal, across the plan run. */
    width: PositiveMmSchema,
    /** Square to the top face. */
    depth: PositiveMmSchema,
  })
  .meta({ id: "Beam" });

/**
 * An A-shaped collar truss: two top chords from `start` and `end` up to `apex`, and a horizontal
 * collar between them. All three points are collinear in plan, with the apex between the feet. The
 * chords' top faces run from `baseTop` at the feet to `apexTop` at the apex; the collar's top face is
 * at `collarTop`. `width` and `depth` are shared by every member. The three members are derived from
 * these values, never stored.
 */
export const TrussSchema = z
  .strictObject({
    id: IdSchema,
    name: z.string().optional(),
    /** One foot. */
    start: PointSchema,
    /** The other foot. */
    end: PointSchema,
    /** The top chords' meeting point, between the feet in plan. */
    apex: PointSchema,
    /** The chords' top faces at the feet, relative to the storey floor. */
    baseTop: MmSchema,
    /** The chords' top faces at the apex. */
    apexTop: MmSchema,
    /** The collar's horizontal top face. */
    collarTop: MmSchema,
    /** Horizontal, across the truss's plan run, shared by every member. */
    width: PositiveMmSchema,
    /** Square to each member's own top face, shared by every member. */
    depth: PositiveMmSchema,
  })
  .meta({ id: "Truss" });

/**
 * A straight open gutter: a rectangular channel with a floor and two sides, open at the top. `start`
 * to `end` is its plan run and it drains to `end`. `startBase` and `endBase` are the heights of its
 * outside underside at each end, relative to the storey floor, so the difference is the fall.
 * `width` and `depth` are outside dimensions, `thickness` the wall of the channel. `outletId` is the
 * wall opening (a doorway) it drains through, if any. Every other dimension is derived, never stored.
 */
export const GutterSchema = z
  .strictObject({
    id: IdSchema,
    name: z.string().optional(),
    start: PointSchema,
    end: PointSchema,
    /** The outside underside at `start`, relative to the storey floor. */
    startBase: MmSchema,
    /** The outside underside at `end`, relative to the storey floor. */
    endBase: MmSchema,
    /** Outside, horizontal, across the run. */
    width: PositiveMmSchema,
    /** Outside, from the underside up to the open top. */
    depth: PositiveMmSchema,
    /** The wall of the channel: its floor and both sides. */
    thickness: PositiveMmSchema,
    /** The wall opening this gutter drains through: an unfilled doorway on this storey. */
    outletId: IdSchema.optional(),
  })
  .meta({ id: "Gutter" });

/**
 * A vertical round downpipe standing at plan point `at`, from `bottom` up to `top` (heights relative
 * to the storey floor; either may be above or below the storey, so a pipe can reach other storeys).
 * `diameter` is outside and `thickness` is the wall of the tube. `outletId` is the wall opening (a
 * doorway, on any storey) it collects from, if any.
 */
export const DownpipeSchema = z
  .strictObject({
    id: IdSchema,
    name: z.string().optional(),
    at: PointSchema,
    top: MmSchema,
    bottom: MmSchema,
    /** Outside. */
    diameter: PositiveMmSchema,
    /** The wall of the tube. */
    thickness: PositiveMmSchema,
    /** The wall opening this pipe collects from: an unfilled doorway, on any storey. */
    outletId: IdSchema.optional(),
  })
  .meta({ id: "Downpipe" });

/**
 * A capping course or projecting cap on a chimney's top: `thickness` deep, standing `projection`
 * proud of the stack's four faces.
 */
export const ChimneyCapSchema = z
  .strictObject({
    /** How far the cap stands out from the stack, on every side. */
    projection: NonNegativeMmSchema,
    /** The cap's depth. Its underside is this far below the stack's `top`. */
    thickness: PositiveMmSchema,
  })
  .meta({ id: "ChimneyCap" });

/** Clay chimney pots standing on a stack's top, evenly spaced along its run. */
export const ChimneyPotsSchema = z
  .strictObject({
    count: z.number().int().positive(),
    /** Outside. */
    diameter: PositiveMmSchema,
    /** How far each pot rises above the stack's top. */
    height: PositiveMmSchema,
  })
  .meta({ id: "ChimneyPots" });

/**
 * A rectangular masonry chimney stack: a plan run `start`→`end` with a `thickness` across it, on the
 * side `justification` names, from `bottom` up to `top` (heights relative to the storey floor; either
 * may lie above or below the storey, so one stack can start inside the building and finish above its
 * roof). An optional `cap` sits on the top, and optional `pots` rise from it. Every other dimension
 * is derived, never stored.
 */
export const ChimneySchema = z
  .strictObject({
    id: IdSchema,
    name: z.string().optional(),
    start: PointSchema,
    end: PointSchema,
    thickness: PositiveMmSchema,
    bottom: MmSchema,
    top: MmSchema,
    /** Where the body sits relative to the start→end line, looking from start towards end. */
    justification: z.enum(["centre", "left", "right"]),
    /** A cap on the stack's top, its upper face at `top`. */
    cap: ChimneyCapSchema.optional(),
    /** Pots standing on the cap, or on `top` when there is no cap. */
    pots: ChimneyPotsSchema.optional(),
  })
  .meta({ id: "Chimney" });

/**
 * Two identical simple console brackets carrying a canopy's board, one inset from each end: a
 * vertical back against the wall, a horizontal top under the board, a short vertical front and a
 * straight chamfer back to the wall at the bottom. Derived geometry, never stored.
 */
export const CanopyCorbelsSchema = z
  .strictObject({
    /** Along the wall. */
    width: PositiveMmSchema,
    /** How far each console hangs below the board's underside. */
    drop: PositiveMmSchema,
    /** Out from the wall face, at most the board's projection. */
    projection: PositiveMmSchema,
    /** From each end of the board to the near corbel edge. */
    inset: NonNegativeMmSchema,
  })
  .meta({ id: "CanopyCorbels" });

/**
 * A flat hood on one face of a wall, over a door or window: a fascia board `width` along the wall
 * from `offsetAlongWall`, standing `projection` out from `face`, its underside at `bottom` and its
 * top `depth` above (heights relative to the storey floor). Optional `corbels` carry it on two
 * consoles. Exported as one IfcCovering (ROOFING) covering its wall. Every other dimension is
 * derived, never stored.
 */
export const CanopySchema = z
  .strictObject({
    id: IdSchema,
    name: z.string().optional(),
    wallId: IdSchema,
    /** The face the hood stands on, looking from the wall's start towards its end. */
    face: z.enum(["left", "right"]),
    /** Distance along the wall from its start to the board's near end; negative where the board
     * overruns the wall's start onto an adjoining coplanar face, as a surround's band may. */
    offsetAlongWall: MmSchema,
    /** Along the wall. */
    width: PositiveMmSchema,
    /** The board's underside, relative to the storey floor. */
    bottom: MmSchema,
    /** Out from the wall face. */
    projection: PositiveMmSchema,
    /** The fascia board's depth, up from `bottom`. */
    depth: PositiveMmSchema,
    /** Two consoles carrying the board, one inset from each end. */
    corbels: CanopyCorbelsSchema.optional(),
  })
  .meta({ id: "Canopy" });

/**
 * A painted architrave band standing proud of one face of a wall, around a rectangle: the inner
 * rectangle (`offsetAlongWall`, `width`, `sillHeight`, `height`) frames an opening or a group of
 * them, and the band runs `bandWidth` outward from it, `proud` out from the face. A U of two jambs
 * and a head when `sillHeight` is 0 (a door at the floor has no threshold band), a full ring
 * otherwise. Exported as one IfcCovering (MOLDING) covering its wall. Every other dimension is
 * derived, never stored.
 */
export const SurroundSchema = z
  .strictObject({
    id: IdSchema,
    name: z.string().optional(),
    wallId: IdSchema,
    /** The face the band stands on, looking from the wall's start towards its end. */
    face: z.enum(["left", "right"]),
    /** Distance along the wall from its start to the inner rectangle's near edge. */
    offsetAlongWall: NonNegativeMmSchema,
    /** The inner rectangle's run along the wall. */
    width: PositiveMmSchema,
    /** The inner rectangle's bottom, relative to the storey floor. */
    sillHeight: NonNegativeMmSchema,
    /** The inner rectangle's height, up from `sillHeight`. */
    height: PositiveMmSchema,
    /** How far the band stands out from the wall face. */
    proud: PositiveMmSchema,
    /** The band's width, outward from the inner rectangle. */
    bandWidth: PositiveMmSchema,
  })
  .meta({ id: "Surround" });

/**
 * The kinds of furniture and sanitary fitting a storey can hold, named for the IFC4 predefined
 * types they export as: `IfcFurnitureTypeEnum` for the first seven, `IfcSanitaryTerminalTypeEnum`
 * (`BATH`, `SHOWER`, `SINK`, `TOILETPAN`, `WASHHANDBASIN`) for the rest.
 */
export const FURNISHING_KINDS = [
  "bed",
  "chair",
  "desk",
  "file-cabinet",
  "shelf",
  "sofa",
  "table",
  "bath",
  "shower",
  "sink",
  "toilet",
  "wash-basin",
] as const;
export const FurnishingKindSchema = z.enum(FURNISHING_KINDS);

/**
 * A piece of furniture or a sanitary fitting. `at` is the centre of its footprint; `rotation` turns
 * it counter-clockwise about `at`, seen from above with plan +y up, from facing plan -y. An omitted
 * size is the kind's default (src/shared/geometry/furnishing.ts), and `elevationOffset` lifts its
 * base above the storey floor.
 */
export const FurnishingSchema = z
  .strictObject({
    id: IdSchema,
    name: z.string().optional(),
    kind: FurnishingKindSchema,
    at: PointSchema,
    rotation: DegSchema.optional(),
    elevationOffset: NonNegativeMmSchema.optional(),
    width: PositiveMmSchema.optional(),
    depth: PositiveMmSchema.optional(),
    height: PositiveMmSchema.optional(),
  })
  .meta({ id: "Furnishing" });

export const TREE_FORMS = ["round", "conical", "palm", "cordyline"] as const;
export const TreeFormSchema = z.enum(TREE_FORMS);

/**
 * A tree: a trunk and a crown, stood on the storey's floor at `at`. Proof of concept: `form`
 * picks the crown (src/shared/geometry/tree.ts); the four lengths size it.
 */
export const TreeSchema = z
  .strictObject({
    id: IdSchema,
    name: z.string().optional(),
    form: TreeFormSchema,
    at: PointSchema,
    elevationOffset: NonNegativeMmSchema.optional(),
    trunkDiameter: PositiveMmSchema,
    trunkHeight: PositiveMmSchema,
    height: PositiveMmSchema,
    canopyDiameter: PositiveMmSchema,
  })
  .meta({ id: "Tree" });

/**
 * One flat, sloping surface of a roof. Its underside is the datum: it is at `eavesHeight` (above the
 * storey floor) along the `eaves` line and rises at `pitch` to the left of it, looking from `eaves.start`
 * towards `eaves.end`. The body rises vertically from the underside by `thickness / cos(pitch)`, so
 * `thickness` is measured square to the slope. Every other height is derived, never stored.
 */
export const RoofPlaneSchema = z
  .strictObject({
    id: IdSchema,
    /** Plan outline. It may overhang the eaves line, where the underside drops below `eavesHeight`. */
    outline: PolygonSchema,
    /** A level line on the underside; the slope rises to its left. */
    eaves: z.strictObject({ start: PointSchema, end: PointSchema }),
    /** The underside's height along the eaves line, relative to the storey floor. */
    eavesHeight: MmSchema,
    /** Degrees above horizontal: 0 is a flat roof, and 90 is excluded. */
    pitch: degFrom(0, 90),
    /** Measured square to the slope. */
    thickness: PositiveMmSchema,
  })
  .meta({ id: "RoofPlane" });

/** A roof: one or more planes, meeting at ridges and hips along shared outline edges. */
export const RoofSchema = z
  .strictObject({
    id: IdSchema,
    name: z.string().optional(),
    planes: z.array(RoofPlaneSchema).min(1),
  })
  .meta({ id: "Roof" });

/**
 * A dormer's roof: one plane rising to the back (`shed`), or two planes meeting at a ridge
 * (`gabled`). `pitch` is degrees above horizontal, with 0 <= pitch < 90.
 */
export const DormerRoofSchema = z
  .discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("shed"), pitch: degFrom(0, 90) }),
    z.strictObject({ kind: z.literal("gabled"), pitch: degFrom(0, 90) }),
  ])
  .meta({ id: "DormerRoof" });

/** A dormer's window: centred across its front wall, with the sill measured from the wall's base. */
export const DormerWindowSchema = z
  .strictObject({
    /** The window component (in `components.windows`) this window is one of. */
    componentId: IdSchema.optional(),
    width: PositiveMmSchema,
    height: PositiveMmSchema,
    sillHeight: NonNegativeMmSchema,
    /** An external sill board on the front wall's outer face. On unless `false`. */
    externalSill: z.boolean().optional(),
  })
  .meta({ id: "DormerWindow" });

/**
 * A dormer: a projecting structure on a sloping roof plane with a vertical front wall and a window,
 * two cheeks, a back wall and its own roof. It is placed in its host plane's frame
 * (src/shared/geometry/dormer.ts): `offsetAlongEaves` from the eaves line's `start`, `offsetUpSlope`
 * up the slope to the front wall's outer face on the plane's top surface, then `width` across the
 * eaves and `depth` on the slope to the back wall. Every height and part is derived, never stored.
 */
export const DormerSchema = z
  .strictObject({
    id: IdSchema,
    name: z.string().optional(),
    /** The roof plane (an id in a roof's `planes` on this storey) the dormer sits on. */
    roofPlaneId: IdSchema,
    /** From the eaves line's `start`, along the eaves, to the front wall's outer face. */
    offsetAlongEaves: NonNegativeMmSchema,
    /** Up the slope, measured on it, to the front wall's outer face. */
    offsetUpSlope: NonNegativeMmSchema,
    /** Outside width across the eaves, cheek outer faces. */
    width: PositiveMmSchema,
    /** The opening's depth measured on the slope, from the front wall to the back wall. */
    depth: PositiveMmSchema,
    /** The front eave above the host plane's top surface at the front face. */
    frontHeight: PositiveMmSchema,
    /** The front, back and cheek walls' horizontal plan thickness. */
    wallThickness: PositiveMmSchema,
    /** The dormer roof's thickness, square to its slope. */
    roofThickness: PositiveMmSchema,
    roof: DormerRoofSchema,
    window: DormerWindowSchema,
  })
  .meta({ id: "Dormer" });

/**
 * A model standing beside this one as grey context, such as the neighbour an end terrace is attached
 * to. It is another full model, found by its output name (`model`, which may name a revision as
 * `model@revision`). Its own plan origin stands at `at` in this model's plan, turned counter-clockwise
 * by `rotation` degrees about it, with its datum `elevation` above this model's (0 when omitted).
 *
 * A `fade` makes it dissolve along a line in this model's plan (openspec change elm-103-fade-out-terrace): drawn as
 * solid as any context at `from`, and fading smoothly to nothing at `to`. It is how a terrace is shown to carry on
 * past the last house modelled.
 *
 * `group` names the set of context models it is shown and hidden with (see `contextGroupId`); with none it
 * is in the group "Other".
 */
export const ContextFadeSchema = z
  .strictObject({ from: PointSchema, to: PointSchema, cutGround: z.boolean().optional() })
  .refine((f) => f.from.x !== f.to.x || f.from.y !== f.to.y, { message: "the fade has no length: from equals to" })
  .meta({ id: "ContextFade" });

export const ContextModelSchema = z
  .strictObject({
    id: IdSchema,
    name: z.string().min(1),
    model: z.string().min(1),
    at: PointSchema,
    rotation: DegSchema,
    elevation: MmSchema.optional(),
    fade: ContextFadeSchema.optional(),
    // The letter-or-digit rule is a refinement, which the JSON Schema leaves out: its pattern, `\p{L}`, is read as the letter p by a
    // validator that does not use the unicode flag. The JSON Schema says the name is not blank; `contextGroupId` needs the rest.
    group: z
      .string()
      .regex(/\S/, "a group name needs a letter or a digit")
      .refine((name) => /[\p{L}\p{N}]/u.test(name), "a group name needs a letter or a digit")
      .optional(),
  })
  .meta({ id: "ContextModel" });

/**
 * A street name drawn on the road: an annotation, not IFC geometry. `from` and `to` are the centreline
 * ends of a straight carriageway run where the name may be drawn, in plan mm; `width` is the
 * kerb-to-kerb carriageway width.
 */
export const StreetSchema = z
  .strictObject({
    id: IdSchema,
    name: z.string().min(1),
    from: PointSchema,
    to: PointSchema,
    /** Optional bend between from and to: the run is from → bend → to. */
    bend: PointSchema.optional(),
    width: PositiveMmSchema,
  })
  .refine(
    (s) => {
      const pts = [s.from, ...(s.bend ? [s.bend] : []), s.to];
      return pts.some((p, i) => i > 0 && (p.x !== pts[i - 1]!.x || p.y !== pts[i - 1]!.y));
    },
    { message: "the street run has no length: from equals to" },
  )
  .meta({ id: "Street" });

export const StoreySchema = z
  .strictObject({
    id: IdSchema,
    name: z.string().min(1),
    /** Finished floor level relative to the building's zero. */
    elevation: MmSchema,
    walls: z.array(WallSchema),
    openings: z.array(OpeningSchema),
    /** Blind pockets in this storey's walls, such as alcoves. */
    recesses: z.array(RecessSchema).optional(),
    slabs: z.array(SlabSchema),
    rooms: z.array(RoomSchema),
    /** Stairs climbing from this storey to a storey above. */
    stairs: z.array(StairSchema).optional(),
    /** Straight guard rails and handrails on this storey. */
    railings: z.array(RailingSchema).optional(),
    /** Straight structural members on this storey. */
    beams: z.array(BeamSchema).optional(),
    /** A-shaped collar trusses on this storey. */
    trusses: z.array(TrussSchema).optional(),
    /** Straight open gutters on this storey. */
    gutters: z.array(GutterSchema).optional(),
    /** Vertical round downpipes standing on this storey. */
    downpipes: z.array(DownpipeSchema).optional(),
    /** Rectangular chimney stacks on this storey, which may reach below or above it. */
    chimneys: z.array(ChimneySchema).optional(),
    /** Flat hoods on this storey's walls, over doors or windows, on corbels or plain. */
    canopies: z.array(CanopySchema).optional(),
    /** Proud architrave bands around rectangles on this storey's walls. */
    surrounds: z.array(SurroundSchema).optional(),
    /** Furniture and sanitary fittings standing on this storey. */
    furnishings: z.array(FurnishingSchema).optional(),
    /** Trees standing on this storey. */
    trees: z.array(TreeSchema).optional(),
    /** Roofs over this storey, their heights relative to its floor. */
    roofs: z.array(RoofSchema).optional(),
    /** Dormers projecting from this storey's roof planes. */
    dormers: z.array(DormerSchema).optional(),
  })
  .meta({ id: "Storey" });

/**
 * A door or window design (construction, not size) shared by every opening that uses it, written
 * to IFC as an IfcDoorType or IfcWindowType. Size belongs to each opening, as on IfcDoor and
 * IfcWindow: one design comes in many sizes. Detail of the design (frame, glazing, panels, ...)
 * goes here as it is added.
 */
const componentBase = {
  id: IdSchema,
  name: z.string().min(1),
};

/** A frame around the inside of the opening, the same width all round. */
export const FrameSchema = z.strictObject({ width: PositiveMmSchema }).meta({ id: "Frame" });

const ratios = z.array(z.number().positive()).min(1);

/** How glazing bars divide a window into panes. Ratios, so one design fits windows of any size. */
export const GlazingSchema = z
  .strictObject({
    /** Widths of the columns of panes, left to right, as ratios: [1, 2, 1] is a wide centre pane. */
    columns: ratios,
    /** Heights of the rows of panes, bottom to top, as ratios: [1, 1] puts a bar half way up. */
    rows: ratios,
    /** Width of the bars between panes. The ratios share out what is left inside the frame. */
    barWidth: PositiveMmSchema,
    /**
     * Optional column ratios per row, bottom to top like `rows`: one entry per row, so a row can
     * carry its own split (a leaded transom of small panes over big plate panes). Row i divides by
     * `rowColumns[i]`; without the field every row divides by `columns`.
     */
    rowColumns: z.array(ratios).optional(),
  })
  .refine((g) => !g.rowColumns || g.rowColumns.length === g.rows.length, {
    message: "rowColumns must have one entry per row",
    path: ["rowColumns"],
  })
  .meta({ id: "Glazing" });

/**
 * Glazing in a door's leaf: panes divided by bars, above a solid lower leaf. The leaf keeps stiles
 * and a head rail `railWidth` wide (100 mm without it); `solidHeight` is the solid leaf below the
 * glass, from its bottom edge.
 * On a sliding door `columns` are the leaves and the grid applies within each leaf.
 */
export const DoorGlazingSchema = z
  .strictObject({
    /** Widths of the columns of panes, left to right, as ratios. */
    columns: ratios,
    /** Heights of the rows of panes, bottom to top, as ratios. */
    rows: ratios,
    /** Width of the bars between panes. The ratios share out what is left inside the stiles. */
    barWidth: PositiveMmSchema,
    /** Solid leaf below the glass, from the leaf's bottom edge. Defaults to the rail width. */
    solidHeight: NonNegativeMmSchema.optional(),
    /**
     * Width of the leaf's framework: the two side stiles and the head rail, and the default
     * bottom rail when `solidHeight` is omitted. Defaults to 100 mm; bars keep `barWidth`.
     */
    railWidth: PositiveMmSchema.optional(),
    /**
     * Optional column ratios per row, bottom to top like `rows`, as on a window: one entry per
     * row, so a row can carry its own split. Within a sliding door's leaf, where `columns` names
     * the leaves, a row without an entry here is a single pane.
     */
    rowColumns: z.array(ratios).optional(),
  })
  .refine((g) => !g.rowColumns || g.rowColumns.length === g.rows.length, {
    message: "rowColumns must have one entry per row",
    path: ["rowColumns"],
  })
  .meta({ id: "DoorGlazing" });

export const DoorComponentSchema = z
  .strictObject({
    ...componentBase,
    /** Frame around the jambs and head; without one the leaf fills the opening. */
    frame: FrameSchema.optional(),
    /** Glazing in the leaf; without it the leaf is plain or four-panel as before. */
    glazing: DoorGlazingSchema.optional(),
    /** Presentation only: the leaf's colour. `wood` (the default) is the existing brown, `pvc` an off-white. */
    material: z.enum(["wood", "pvc"]).optional(),
  })
  .meta({ id: "DoorComponent" });

export const WindowComponentSchema = z
  .strictObject({
    ...componentBase,
    /** Frame; without one the glass fills the opening. */
    frame: FrameSchema.optional(),
    /** Glazing bars, dividing what is inside the frame; without them the window is a single pane. */
    glazing: GlazingSchema.optional(),
  })
  .meta({ id: "WindowComponent" });

export const ComponentsSchema = z
  .strictObject({
    doors: z.array(DoorComponentSchema),
    windows: z.array(WindowComponentSchema),
  })
  .meta({ id: "Components" });

const NamedSchema = z.strictObject({ id: IdSchema, name: z.string().min(1) });

export const SiteSchema = z
  .strictObject({
    id: IdSchema,
    name: z.string().min(1),
    /** Angle of true north, counter-clockwise from plan +y. Default 0 (north is up). */
    northAngle: DegSchema.optional(),
    /** Angle of the front's outward direction, counter-clockwise from plan +y. Default 180 (south). */
    frontAngle: DegSchema.optional(),
  })
  .meta({ id: "Site" });

/**
 * The building. `groundLevel` is where the ground is against it, on the datum of storey `elevation`
 * and so usually at or below the ground floor's 0. Omitted, it means 0: the ground floor is at
 * ground. One level for the whole plot; it changes no geometry, only what is said about it
 * (the IFC's ElevationOfTerrain and each storey's AboveGround, the plans and the viewer's ground mesh).
 */
export const BuildingSchema = z
  .strictObject({
    id: IdSchema,
    name: z.string().min(1),
    groundLevel: MmSchema.optional(),
  })
  .meta({ id: "Building" });

export const BuildingModelSchema = z.strictObject({
  schemaVersion: z.literal(SCHEMA_VERSION),
  project: NamedSchema,
  site: SiteSchema,
  building: BuildingSchema,
  /** Door and window designs that openings refer to by componentId. */
  components: ComponentsSchema.optional(),
  storeys: z.array(StoreySchema).min(1),
  /** Other models standing beside this one, drawn as grey context and kept out of its measures and checks. */
  context: z.array(ContextModelSchema).optional(),
  /** Street names drawn on their carriageways in plans and the 3D viewer; annotations, not IFC geometry. */
  streets: z.array(StreetSchema).optional(),
});

export type Point = z.infer<typeof PointSchema>;
export type Polygon = z.infer<typeof PolygonSchema>;
export type Wall = z.infer<typeof WallSchema>;
export type Swing = z.infer<typeof SwingSchema>;
export type Door = z.infer<typeof DoorSchema>;
export type Window = z.infer<typeof WindowSchema>;
export type RoofWindow = z.infer<typeof RoofWindowSchema>;
export type Recess = z.infer<typeof RecessSchema>;
export type Opening = z.infer<typeof OpeningSchema>;
/** An opening hosted by a wall: a door or a window, with a `wallId`. */
export type WallOpening = Door | Window;
export type Reveal = z.infer<typeof RevealSchema>;
export type Arch = z.infer<typeof ArchSchema>;
export type DoorComponent = z.infer<typeof DoorComponentSchema>;
export type DoorGlazing = z.infer<typeof DoorGlazingSchema>;
export type WindowComponent = z.infer<typeof WindowComponentSchema>;
export type Components = z.infer<typeof ComponentsSchema>;
export type Glazing = z.infer<typeof GlazingSchema>;
export type Slab = z.infer<typeof SlabSchema>;
export type Room = z.infer<typeof RoomSchema>;
export type StairFlight = z.infer<typeof StairFlightSchema>;
export type StairLanding = z.infer<typeof StairLandingSchema>;
export type StairWinder = z.infer<typeof StairWinderSchema>;
export type StairSegment = z.infer<typeof StairSegmentSchema>;
export type Stair = z.infer<typeof StairSchema>;
export type Railing = z.infer<typeof RailingSchema>;
export type Beam = z.infer<typeof BeamSchema>;
export type Truss = z.infer<typeof TrussSchema>;
export type Gutter = z.infer<typeof GutterSchema>;
export type Downpipe = z.infer<typeof DownpipeSchema>;
export type Chimney = z.infer<typeof ChimneySchema>;
export type CanopyCorbels = z.infer<typeof CanopyCorbelsSchema>;
export type Canopy = z.infer<typeof CanopySchema>;
export type Surround = z.infer<typeof SurroundSchema>;
export type FurnishingKind = (typeof FURNISHING_KINDS)[number];
export type Furnishing = z.infer<typeof FurnishingSchema>;
export type TreeForm = (typeof TREE_FORMS)[number];
export type Tree = z.infer<typeof TreeSchema>;
export type RoofPlane = z.infer<typeof RoofPlaneSchema>;
export type Roof = z.infer<typeof RoofSchema>;
export type DormerRoof = z.infer<typeof DormerRoofSchema>;
export type DormerWindow = z.infer<typeof DormerWindowSchema>;
export type Dormer = z.infer<typeof DormerSchema>;
export type ContextFade = z.infer<typeof ContextFadeSchema>;
export type ContextModel = z.infer<typeof ContextModelSchema>;
export type Street = z.infer<typeof StreetSchema>;
export type Storey = z.infer<typeof StoreySchema>;
export type Site = z.infer<typeof SiteSchema>;
export type Building = z.infer<typeof BuildingSchema>;
export type BuildingModel = z.infer<typeof BuildingModelSchema>;
