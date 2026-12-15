/**
 * Elmstead, stairwell extension: the split-level rear extension that holds both stairs' half
 * landings, enlarged to 3.0 m × 3.0 m clear inside, under a gable roof of its own (user,
 * 15 December 2026).
 *
 *            party wall (plan +y)
 *   +--------+==================+           existing:  1.225 m out × 2.0 m across, inside
 *   |        |                  |  garden   proposed:  3.0 m out   × 3.0 m across, inside
 *   |  core  |   3.0 × 3.0 m    |
 *   |        |   ridge ------>  |  gable end faces the garden
 *   |        +------------------+
 *   |        |  (patio, 1 m narrower)
 *
 * It grows out into the garden (its rear wall's outside face from 10.425 m to 12.2 m) and towards
 * the end wall (its right wall's outside face from 5.9 m to 4.9 m), at every level it has: the
 * basement, the rear hall, the main half landing and the attic half landing. The party side cannot
 * move. The core's rear walls already close every level behind it, so nothing inside the house
 * changes; the stairs, the half landings' stair edges and the basement stair's well stay where they
 * are, and the extension's floors (rear hall, main half landing, the attic half landing's void
 * behind its back wall) fill the larger footprint.
 *
 * The roof is a gable, its ridge running out from the house into the garden, its eaves along the
 * party wall and the right wall. It is pitched as the main roof's rear slope (about 38°) and tucked
 * under the main roof: the ridge's top stays just below the main roof's rear eaves where the two meet
 * at the core's rear wall, so the main roof is not cut. That puts the extension's eaves only just
 * above the attic half landing, so its side walls stop at the eaves and the attic half landing keeps
 * only the gable at the rear. The main roof's rear overhang now stops where the wider extension
 * begins, and the rear gutter and its downpipe move with it.
 *
 * Outside, the basement patio and the garden's wing pull back to the new walls; the patio keeps its
 * 5 m depth from the Garden Room (owner).
 *
 * Provisional, for the user to iterate on: the pitch and the ridge's height, the gutter on the
 * right eaves and its downpipe at the rear corner, and the windows, re-centred on the longer rear
 * wall at their current sizes. There is no gutter on the party side's eaves yet.
 */
import {
  add,
  div,
  downpipe,
  gutter,
  m,
  mm,
  pitchFrom,
  pt,
  remove,
  replace,
  revise,
  riseOver,
  roof,
  roofPlane,
  sub,
  undersideAt,
  update,
  wall,
  type Downpipe,
  type Gutter,
  type Opening,
  type Point,
  type Roof,
  type RoofPlane,
  type Room,
  type Slab,
  type Wall,
} from "../../../../src/backend/model/index.js";
import base from "../../index.js";
import {
  atticFloor,
  atticHalfLanding,
  atticRearEaves,
  atticRoofPitch,
  atticRoofThickness,
  basementFloor,
  brickT,
  coreD,
  coreW,
  extRearX,
  extRightY,
  gutterOverhang,
  partyT,
} from "../../shared.js";

// ── The new outline ──────────────────────────────────────────────────────────
const clear = m(3); // inside, both ways (user)
const partyIn = sub(coreD, partyT);

const newRearX = add(add(coreW, clear), brickT); // 12200, the rear wall's outside face
const newRearIn = sub(newRearX, brickT); // 12025
const newRightY = sub(sub(partyIn, clear), brickT); // 4900, the right wall's outside face
const newRightIn = add(newRightY, brickT); // 5075

const oldRearIn = sub(extRearX, brickT); // 10250
const oldRightIn = add(extRightY, brickT); // 6075
/** The garden's wing stops 300 mm short of the extension's right wall, so the patio turns the corner. */
const wingInset = mm(300);

/**
 * Plan coordinates on the extension's old outline, moved to the new one. Only for elements that
 * lie wholly on the extension and the patio and garden around it: the same values recur inside the
 * core (the stair well's edge is also at 6075), where they must stay.
 */
const moveX = (x: number): number => (x === extRearX ? newRearX : x === oldRearIn ? newRearIn : x);
const moveY = (y: number): number =>
  y === extRightY
    ? newRightY
    : y === oldRightIn
      ? newRightIn
      : y === add(extRightY, wingInset)
        ? add(newRightY, wingInset)
        : y;
const move = (p: Point): Point => pt(mm(moveX(p.x)), mm(moveY(p.y)));

const moveWall = (id: string) => update(id, (w: Wall) => ({ ...w, start: move(w.start), end: move(w.end) }));
const moveSlab = (id: string) => update(id, (s: Slab) => ({ ...s, outline: s.outline.map(move) }));
const moveRoom = (id: string) => update(id, (r: Room) => ({ ...r, outline: r.outline.map(move) }));

const same = (p: Point, x: number, y: number): boolean => p.x === x && p.y === y;
/** An outline with the point at (x, y) replaced by `by`; it must be there. */
function splice(outline: Point[], x: number, y: number, by: Point[]): Point[] {
  const i = outline.findIndex((p) => same(p, x, y));
  if (i < 0) throw new Error(`no outline point at (${x}, ${y})`);
  return [...outline.slice(0, i), ...by, ...outline.slice(i + 1)];
}

/**
 * The floors that reach into the core (the rear hall's and the main half landing's), as they were
 * from the core out to the old rear wall, with the new strip beside the core and the new depth
 * behind the stair added. Going round from the core's rear face, out along the new right wall, back
 * along the rear wall and the party wall.
 */
const grownCorner = [pt(coreW, oldRightIn), pt(coreW, newRightIn), pt(newRearIn, newRightIn), pt(newRearIn, partyIn)];

// ── The roof ─────────────────────────────────────────────────────────────────
// Heights are above the attic half landing, the storey that carries the roof, as the base's are.
/** The main roof's rear eaves, the underside where it bears on the core's rear wall. */
const mainEaves = sub(add(atticFloor.elevation, atticRearEaves.height), atticHalfLanding.elevation); // 1650
/** The ridge's top stays this far under the main roof's eaves. */
const ridgeClearance = mm(10);
const pitch = atticRoofPitch.rear;
const ridgeUnder = mm(mainEaves - ridgeClearance - Math.ceil(atticRoofThickness / Math.cos((pitch * Math.PI) / 180)));
// The span is odd (3525 mm), so the ridge sits half a millimetre off centre and each plane takes
// its own pitch from the shared rise: the planes then meet exactly on the ridge.
const ridgeY = mm(Math.round((newRightY + coreD) / 2));
const rightRun = sub(ridgeY, newRightY);
const partyRun = sub(coreD, ridgeY);
const eaves = mm(Math.round(ridgeUnder - riseOver(rightRun, pitch)));
if (eaves <= 0) throw new Error(`the extension's eaves (${eaves} mm) are not above the attic half landing`);
const rise = sub(ridgeUnder, eaves);

const roofOut = sub(newRightY, gutterOverhang); // the right plane runs on past the eaves for the gutter
const rightPlane = roofPlane(
  "roof-extension-right",
  [pt(coreW, roofOut), pt(newRearX, roofOut), pt(newRearX, ridgeY), pt(coreW, ridgeY)],
  {
    // Along the right eaves, out from the house, so the slope rises to its left: towards the ridge.
    eaves: { start: pt(coreW, newRightY), end: pt(newRearX, newRightY) },
    eavesHeight: eaves,
    pitch: pitchFrom(rise, rightRun),
    thickness: atticRoofThickness,
  },
);
// No overhang over the party line: the neighbour's side.
const partyPlane = roofPlane(
  "roof-extension-party",
  [pt(coreW, ridgeY), pt(newRearX, ridgeY), pt(newRearX, coreD), pt(coreW, coreD)],
  {
    eaves: { start: pt(newRearX, coreD), end: pt(coreW, coreD) },
    eavesHeight: eaves,
    pitch: pitchFrom(rise, partyRun),
    thickness: atticRoofThickness,
  },
);
const extensionRoof: Roof = roof("roof-extension", [rightPlane, partyPlane], { name: "Extension roof" });

/** The gable's underside at a plan y: on whichever plane is over it. */
const undersideAtY = (y: number, x: number): number =>
  y <= ridgeY ? undersideAt(rightPlane, pt(mm(x), mm(y))) : undersideAt(partyPlane, pt(mm(x), mm(y)));

/** A wall running in plan +y at x, its top following the gable's underside from y0 to y1. */
const gableProfile = (x: number, y0: number, y1: number) => {
  const ys = [y0, ...(ridgeY > y0 && ridgeY < y1 ? [ridgeY] : []), y1];
  return ys.map((y) => ({ along: mm(y - y0), up: mm(undersideAtY(y, x)) }));
};

// ── Rainwater ────────────────────────────────────────────────────────────────
// The main rear gutter keeps its section and fall and now ends short of the extension's right
// gutter, its downpipe clear of it (the base's pipe stood a bracket off the old right wall).
const mainPipeY = mm(4600);

// The extension's gutter runs along the right eaves, the slope's edge plus a little, as the base's
// rear gutter does, and falls out to the rear corner, where its downpipe stands just past the gable.
const extGutterY = sub(roofOut, mm(20));
const extDepth = mm(55);
const extPipeDiameter = mm(50);
const extPipeX = add(newRearX, add(div(extPipeDiameter, 2), mm(30)));
const extEndBase = mm(undersideAt(rightPlane, pt(coreW, roofOut)) - 14 - extDepth);
const extStartBase = add(extEndBase, mm(10));

export default revise(base, [
  // ── Basement ──
  moveWall("wall-party-extension-basement"),
  moveWall("wall-extension-rear-basement"),
  moveWall("wall-extension-right-basement"),
  moveSlab("slab-basement"),
  moveRoom("room-rear-hall-basement"),
  moveWall("wall-patio-retaining-wing"),
  moveWall("wall-patio-retaining-garden"),
  moveSlab("slab-basement-patio"),

  // ── Garden ──
  moveWall("wall-garden-party-fence"),
  moveSlab("slab-rear-garden-border"),

  // ── Rear hall ──
  moveWall("wall-party-extension"),
  moveWall("wall-extension-rear"),
  moveWall("wall-extension-right"),
  // The basement stair's well (behind the spine, up to the old rear wall) stays open; the floor
  // fills the rest, behind the stair's top and beside the core.
  update("slab-rear-hall", (s: Slab) => ({
    ...s,
    outline: splice(s.outline, oldRearIn, oldRightIn, [...grownCorner, pt(oldRearIn, partyIn)]),
  })),
  update("room-rear-hall", (r: Room) => ({
    ...r,
    outline: splice(r.outline, oldRearIn, oldRightIn, [...grownCorner, pt(oldRearIn, partyIn)]),
  })),

  // ── Main half landing ──
  // Its walls now rise past the attic half landing to the gable's eaves.
  ...[
    "wall-party-extension-main-half-landing",
    "wall-extension-rear-main-half-landing",
    "wall-extension-right-main-half-landing",
  ].map((id) =>
    update(id, (w: Wall) => ({ ...w, start: move(w.start), end: move(w.end), height: add(w.height!, eaves) })),
  ),
  update("slab-main-half-landing", (s: Slab) => {
    const grown = splice(s.outline, oldRearIn, oldRightIn, grownCorner);
    return { ...s, outline: grown.filter((p) => !same(p, oldRearIn, partyIn)) };
  }),

  // ── Attic half landing ──
  // The side walls are now below the eaves, on the main half landing; the rear is the gable.
  remove("wall-party-extension-attic-half-landing", "wall-extension-right-attic-half-landing"),
  replace(
    wall("wall-extension-rear-attic-half-landing", pt(newRearX, newRightY), pt(newRearX, partyIn), {
      thickness: brickT,
      justification: "left",
      profile: gableProfile(newRearX, newRightY, partyIn),
    }),
  ),
  // The wall at the back of the landing stops under the gable instead of the old single slope.
  update("wall-attic-half-landing-back", (w: Wall) => {
    const { height: _height, ...rest } = w;
    return { ...rest, profile: gableProfile(coreW, w.start.y, w.end.y) };
  }),
  moveSlab("slab-attic-half-landing-behind"),
  replace(extensionRoof),
  replace(
    gutter(
      "gutter-extension-rear",
      pt(add(coreW, mm(50)), extGutterY),
      pt(sub(extPipeX, div(extPipeDiameter, 2)), extGutterY),
      {
        startBase: extStartBase,
        endBase: extEndBase,
        width: mm(100),
        depth: extDepth,
        thickness: mm(3),
        name: "Extension gutter",
      },
    ),
  ),

  // ── Ground floor: the downpipes ──
  update("downpipe-rear", (d: Downpipe) => ({ ...d, at: pt(d.at.x, mainPipeY) })),
  replace(
    downpipe("downpipe-extension-rear", pt(extPipeX, extGutterY), {
      top: add(atticHalfLanding.elevation, add(extEndBase, mm(3))),
      bottom: basementFloor.elevation,
      diameter: extPipeDiameter,
      thickness: mm(2),
      name: "Extension downpipe",
    }),
  ),

  // ── Attic: the main roof and its rear gutter ──
  update("roof-attic", (r: Roof) => ({
    ...r,
    planes: r.planes.map((p: RoofPlane): RoofPlane => ({
      ...p,
      outline: p.outline.map((q) => (q.y === extRightY ? pt(q.x, newRightY) : q)),
    })),
  })),
  update("gutter-rear", (g: Gutter) => ({ ...g, end: pt(g.end.x, add(mainPipeY, mm(34))) })),

  // ── Windows: re-centred on the longer rear wall, inside the room ──
  ...["window-rear-hall", "window-main-half-landing"].map((id) =>
    update(id, (o: Opening) => ({ ...o, offsetAlongWall: add(brickT, div(sub(clear, o.width), 2)) })),
  ),
]);
