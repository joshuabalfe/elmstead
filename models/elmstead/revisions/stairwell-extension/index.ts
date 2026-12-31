/**
 * Elmstead, stairwell extension: the split-level rear extension that holds both stairs' half
 * landings, enlarged to 2.8 m out × 3.1 m across clear inside, under a gable roof of its own
 * (user, 15 December 2026, at 3.0 m × 3.0 m then brought in 200 mm each way; widened 300 mm
 * across, owner, 31 December 2026).
 *
 *            party wall (plan +y)
 *   +--------+==================+           existing:  1.225 m out × 2.0 m across, inside
 *   |        |                  |  garden   proposed:  2.8 m out   × 3.1 m across, inside
 *   |  core  |  2.8 × 3.1 m     |
 *   |        |   ridge ------>  |  gable end faces the garden
 *   |        +------------------+
 *   |        |  (patio, 0.975 m narrower)
 *
 * Its rear and right walls are 350 mm thick, as the party wall is (user), in place of the base's
 * 175 mm brick, so all three outside walls match. It grows out into the garden (its rear wall's
 * outside face from 10.425 m to 12.175 m) and towards the end wall (its right wall's outside face
 * from 5.9 m to 4.925 m), at every level it has: the
 * basement, the rear hall, the main half landing and the attic half landing. The party side cannot
 * move. The core's rear walls already close every level behind it, so nothing inside the house
 * moves; the stairs, the half landings' stair edges and the basement stair's well stay where they
 * are, and the extension's floors (rear hall, main half landing, the attic half landing's floor
 * behind its back wall) fill the larger footprint. The stretch of the core's rear walls the wider
 * extension now encloses loses its outside covering; the remaining back wall and the extension's
 * outside walls take the house's green covering (owner, 31 December 2026), with the stairwell
 * extension applied.
 *
 * Above the rear hall, each half landing gains a room behind a wall on the core's rear wall line,
 * with a centred door from the landing (user): an Office on the main half landing and a Family
 * Bathroom on the attic half landing. The landings themselves are rooms too, so each door has a room
 * either side.
 *
 * The roof is a gable, its ridge running out from the house into the garden, its eaves along the
 * party wall and the right wall. Its walls rise to the attic floor's level (user), in line with the
 * core's walls, 200 mm under the main roof's rear eaves (on the attic's wall plate), and it is
 * pitched as the main roof's rear slope (about 38°). Its ridge is above the main roof's eaves, so
 * the gable tucks under the main roof's eaves at the core's corners and runs back into the main roof's
 * rear slope as a cross gable: the two meet in a valley each side, and the main slope is cut back
 * along them, opening the attic stair's well to the gable's roof space. The stair's roof window, in
 * the main slope over the extension, is taken out (user). The main roof's rear overhang now stops where the wider
 * extension begins, and the rear gutter and its downpipe move with it.
 *
 * Outside, the basement patio and the garden's wing pull back to the new walls; the patio keeps its
 * 5 m depth from the Garden Room (owner).
 *
 * Inside, a wall with a door separates the extension from the landing. The stair spine walls, the
 * lobby screen and the partition across the main half landing's party side stay; removing them is
 * its own revision (`../remove-stair-separation.ts`). The extension's party wall takes the house's
 * outside covering, as its other walls do.
 *
 * Provisional, for the user to iterate on: the pitch and the ridge's height, the gutter on the
 * right eaves and its downpipe at the rear corner, and the windows, centred under the ridge on the rear
 * wall at their current sizes. There is no gutter on the party side's eaves yet.
 */
import {
  add,
  addTo,
  centredOn,
  div,
  door,
  face,
  mid,
  remove,
  stair,
  stairFlight,
  storeyOf,
  downpipe,
  gutter,
  m,
  mm,
  pitchFrom,
  pt,
  replace,
  revise,
  riseOver,
  roof,
  roofPlane,
  runFor,
  sub,
  undersideAt,
  update,
  wall,
  openingOf,
  slabOf,
  wallOf,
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
import { crossWindow, glazedBackDoor, internalDoor } from "../../components/index.js";
import base from "../../index.js";
import {
  atticFloor,
  atticHalfLanding,
  halfLandingSlabT,
  mainHalfLanding,
  atticRearEaves,
  atticRoofPitch,
  atticRoofThickness,
  basementFloor,
  brickT,
  coreD,
  coreW,
  extRearX,
  exteriorCovering,
  extRightY,
  gutterOverhang,
  partyT,
} from "../../shared.js";

// ── The new outline ──────────────────────────────────────────────────────────
const clearOut = m(2.8); // inside, out from the core (user)
const clearAcross = m(3.1); // inside, across from the party wall (owner: 300 mm wider, 31 December 2026)
const partyIn = sub(coreD, partyT);

/** The extension's rear and right walls, as thick as the party wall (user). */
const extT = partyT; // 350
const newRearX = add(add(coreW, clearOut), extT); // 12175, the rear wall's outside face
const newRearIn = sub(newRearX, extT); // 11825
const newRightY = sub(sub(partyIn, clearAcross), extT); // 4625, the right wall's outside face
const newRightIn = add(newRightY, extT); // 4975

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
/** The rear and right walls are also thickened, inwards from their new outside faces. */
const moveOuterWall = (id: string) =>
  update(id, (w: Wall) => ({ ...w, start: move(w.start), end: move(w.end), thickness: extT }));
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

// ── The WC in the widened rear hall ──────────────────────────────────────────
// The widened extension adds 1100 mm across the rear hall's south side; a 100 mm partition on the
// old hall's edge closes a 1000 mm clear WC against the extension's right wall, leaving the hall
// itself its original 2 m clear across to the party wall (owner, 31 December 2026).
const wcWall = wall("wall-rear-hall-wc", pt(coreW, oldRightIn), pt(newRearIn, oldRightIn), {
  thickness: mm(100),
  height: wallOf(base, "wall-extension-rear").height!,
  justification: "right", // body south, into the widened strip; the line is the wall's north face
  name: "WC partition wall",
});
const wcNorthY = sub(oldRightIn, wcWall.thickness);
const wcRoom: Room = {
  id: "room-wc-rear-hall",
  name: "WC",
  outline: [pt(coreW, newRightIn), pt(newRearIn, newRightIn), pt(newRearIn, wcNorthY), pt(coreW, wcNorthY)],
};
/** A standard internal door, 768 × 1980 mm to fit under the half landing's slab, centred on the WC wall. */
const wcDoorSize = { width: mm(768), height: mm(1980) };
const wcDoor = door(
  "door-wc-rear-hall",
  wcWall,
  centredOn(wcWall, mid(coreW, newRearIn), wcDoorSize.width),
  internalDoor,
  wcDoorSize,
  { opensInto: "north", hingeAt: "west" },
);

// ── The roof ─────────────────────────────────────────────────────────────────
// Heights are above the attic half landing, the storey that carries the roof, as the base's are.
/**
 * The extension's walls rise to the attic floor's level, in line with the core's walls below the
 * attic's wall plate (user), and its eaves are there.
 */
const eaves = sub(atticFloor.elevation, atticHalfLanding.elevation); // 1450
/** The main roof's rear eaves, on the wall plate: the underside where it bears on the core's rear wall. */
const mainEaves = sub(add(atticFloor.elevation, atticRearEaves.height), atticHalfLanding.elevation); // 1650
/** How far the main roof's eaves stand above the extension's. */
const eavesStep = sub(mainEaves, eaves);
const pitch = atticRoofPitch.rear;
// The ridge is centred on the extension's outside, and both roof edges finish flush with the walls'
// outside faces, so the gable is symmetric from the garden (user). With all three walls the same
// thickness, that is also the room's centre line. Each plane takes its own pitch from the shared
// rise, so they meet exactly on the ridge however the span rounds.
const ridgeY = mm(Math.round((newRightY + coreD) / 2));
const rightRun = sub(ridgeY, newRightY);
const partyRun = sub(coreD, ridgeY);
const rise = mm(Math.round(riseOver(rightRun, pitch)));
/**
 * Where the ridge meets the main roof's rear slope, in plan, and where each valley's foot meets the
 * core's rear wall: the gable's slopes climb the eaves step there, so below the feet the gable runs
 * under the main roof's eaves to the wall.
 */
const valleyX = sub(coreW, mm(Math.round(runFor(sub(rise, eavesStep), pitch))));
const rightFootY = add(newRightY, mm(Math.round((eavesStep * rightRun) / rise)));
const partyFootY = sub(coreD, mm(Math.round((eavesStep * partyRun) / rise)));

// No overhang on either side: the party side's would hang over the neighbour, so the right side's
// finishes flush too, its gutter on a fascia.
const rightPlane = roofPlane(
  "roof-extension-right",
  [pt(coreW, newRightY), pt(newRearX, newRightY), pt(newRearX, ridgeY), pt(valleyX, ridgeY), pt(coreW, rightFootY)],
  {
    // Along the right eaves, out from the house, so the slope rises to its left: towards the ridge.
    eaves: { start: pt(coreW, newRightY), end: pt(newRearX, newRightY) },
    eavesHeight: eaves,
    pitch: pitchFrom(rise, rightRun),
    thickness: atticRoofThickness,
  },
);
const partyPlane = roofPlane(
  "roof-extension-party",
  [pt(valleyX, ridgeY), pt(newRearX, ridgeY), pt(newRearX, coreD), pt(coreW, coreD), pt(coreW, partyFootY)],
  {
    eaves: { start: pt(newRearX, coreD), end: pt(coreW, coreD) },
    eavesHeight: eaves,
    pitch: pitchFrom(rise, partyRun),
    thickness: atticRoofThickness,
  },
);
const extensionRoof: Roof = roof("roof-extension", [rightPlane, partyPlane], { name: "Extension roof" });

/** The main rear slope, cut back along the valleys, and its overhang stopped at the extension's. */
function cutMainRear(outline: Point[]): Point[] {
  const verge = outline.find((p) => p.x === coreW && p.y > ridgeY)!; // the party verge's corner
  if (verge.y < partyFootY) throw new Error("the party valley's foot is past the main roof's verge");
  let cut = splice(outline, add(coreW, gutterOverhang), extRightY, [pt(add(coreW, gutterOverhang), newRightY)]);
  cut = splice(cut, coreW, extRightY, [pt(coreW, rightFootY), pt(valleyX, ridgeY)]);
  return splice(cut, coreW, verge.y, [pt(coreW, partyFootY), pt(coreW, verge.y)]);
}

/** The gable's underside at a plan y: on whichever plane is over it. */
const undersideAtY = (y: number, x: number): number =>
  y <= ridgeY ? undersideAt(rightPlane, pt(mm(x), mm(y))) : undersideAt(partyPlane, pt(mm(x), mm(y)));

/** A wall running in plan +y at x, its top following the gable's underside from y0 to y1. */
const gableProfile = (x: number, y0: number, y1: number) => {
  const ys = [y0, ...(ridgeY > y0 && ridgeY < y1 ? [ridgeY] : []), y1];
  return ys.map((y) => ({ along: mm(y - y0), up: mm(undersideAtY(y, x)) }));
};

// ── Rainwater ────────────────────────────────────────────────────────────────
// The extension's gutter hangs on a fascia along the right eaves, its inner edge 10 mm off the
// wall, and falls out to the rear corner, where its downpipe stands just past the gable. It starts
// clear of the main roof's overhang, which runs on to the extension's right wall.
const extWidth = mm(100);
const extGutterY = sub(newRightY, add(div(extWidth, 2), mm(10)));

// The main rear gutter keeps its section and fall and now ends short of the extension's gutter, its
// 68 mm downpipe a bracket's depth (30 mm) clear of that gutter's outer edge.
const mainPipeRadius = mm(34);
const mainPipeY = sub(sub(extGutterY, div(extWidth, 2)), add(mm(30), mainPipeRadius));
const extDepth = mm(55);
const extPipeDiameter = mm(50);
const extPipeX = add(newRearX, add(div(extPipeDiameter, 2), mm(30)));
const extEndBase = mm(undersideAt(rightPlane, pt(coreW, newRightY)) - 14 - extDepth);
const extStartBase = add(extEndBase, mm(10));

// ── The attic half landing's back wall ───────────────────────────────────────
// It rises to the gable's underside and runs the room's full width, from the new right wall's inside
// face to the party wall (user), so the strip the extension gains beside the core is closed too.
const baseBack = wallOf(base, "wall-attic-half-landing-back");
// Its face behind the landing is now inside the extension's top room, so it loses the outside
// covering it had towards the old roof space.
const { height: _baseBackHeight, covering: _baseBackCovering, ...baseBackRest } = baseBack;
const backStart = pt(baseBack.start.x, newRightIn);
const backWall: Wall = {
  ...baseBackRest,
  start: backStart,
  profile: gableProfile(backStart.x, backStart.y, baseBack.end.y),
};
/** The room behind it, the family bathroom (user): from the wall's rear face to the extension's inner faces. */
const familyBathroom: Room = {
  id: "room-family-bathroom",
  name: "Family Bathroom",
  outline: [
    pt(face(backWall, "east"), newRightIn),
    pt(newRearIn, newRightIn),
    pt(newRearIn, partyIn),
    pt(face(backWall, "east"), partyIn),
  ],
};
/** An internal door from the landing into the room behind, centred under the ridge (user). */
const backDoorSize = { width: mm(768), height: m(2.1) }; // the house's internal doors
const backDoor = door(
  "door-attic-half-landing-back",
  backWall,
  sub(sub(ridgeY, backStart.y), div(backDoorSize.width, 2)),
  internalDoor,
  backDoorSize,
  { opensInto: "east", hingeAt: "south" },
);

// ── The gable's window ───────────────────────────────────────────────────────
// A square head with a simple four-pane cross split (user, 27 December 2026): the earlier segmental
// arch and the small-pane grids give way to one vertical and one horizontal bar.
// Like the main half landing's window below it (user): the same width and sill, centred under the
// ridge. That window's 2.1 m height would run above the gable's slopes at its jambs, so
// it is as tall as fits, in 50 mm steps, with 250 mm of wall left over its corners for the lintel.
const halfLandingWindow = openingOf(base, "window-main-half-landing") as Opening & { kind: "window" };
const gableJambY = sub(ridgeY, div(halfLandingWindow.width, 2));
const gableWindowHeight = mm(
  Math.min(
    halfLandingWindow.height,
    Math.floor((undersideAtY(gableJambY, newRearX) - halfLandingWindow.sillHeight - 250) / 50) * 50,
  ),
);
const gableWindow: Opening = {
  ...halfLandingWindow,
  id: "window-attic-half-landing-gable",
  wallId: "wall-extension-rear-attic-half-landing",
  offsetAlongWall: sub(gableJambY, newRightY),
  height: gableWindowHeight,
  componentId: crossWindow.id,
};

/**
 * The wall between the main half landing and the extension (user): on the core's rear wall line,
 * its body on the extension's side so the landing keeps its full depth for the stair's turn, and as
 * thin as the attic half landing's back wall above it (100 mm), so the two stack. It runs the room's
 * full width, from the right wall's inside face to the party wall, and rises from the landing to the
 * underside of the attic half landing's floor.
 */
const landingExtensionWall = wall("wall-main-half-landing-extension", pt(coreW, newRightIn), pt(coreW, partyIn), {
  thickness: baseBack.thickness,
  height: sub(sub(atticHalfLanding.elevation, halfLandingSlabT), mainHalfLanding.elevation),
  justification: "right", // body towards the rear, in the extension
});

/**
 * The two half landings' floors, as rooms: from the flights' tops (the half landing's front edge) to
 * the wall into the extension, across the stair's width. They make each door into the extension an
 * internal one, with a room either side, which is what draws it as a panelled door (user).
 */
const halfLandingFront = slabOf(base, "slab-attic-half-landing").outline[0]!.x; // 8010
const landingRoom = (id: string): Room => ({
  id,
  name: "Landing",
  outline: [pt(halfLandingFront, oldRightIn), pt(coreW, oldRightIn), pt(coreW, partyIn), pt(halfLandingFront, partyIn)],
});

/** The room behind it, the office (user): from the wall's rear face to the extension's inner faces. */
const office: Room = {
  id: "room-office",
  name: "Office",
  outline: [
    pt(face(landingExtensionWall, "east"), newRightIn),
    pt(newRearIn, newRightIn),
    pt(newRearIn, partyIn),
    pt(face(landingExtensionWall, "east"), partyIn),
  ],
};

/** A door through it into the room, centred under the ridge, as the attic half landing's is (user). */
const landingExtensionDoor = door(
  "door-main-half-landing-extension",
  landingExtensionWall,
  sub(sub(ridgeY, newRightIn), div(backDoorSize.width, 2)),
  internalDoor,
  backDoorSize,
  { opensInto: "east", hingeAt: "south" },
);

// ── The rear hall's garden door ──────────────────────────────────────────────
// In place of the rear hall's window, a glazed back door out to the garden (user), centred under the
// ridge. The rear hall's ceiling is the main half landing's underside, about 2.09 m up, so the door
// is a standard 838 × 1980 mm rather than the house's 2.1 m; it opens in, hinged on the party side.
const rearHallRear = wallOf(base, "wall-extension-rear");
const rearHallRearMoved: Wall = {
  ...rearHallRear,
  start: move(rearHallRear.start),
  end: move(rearHallRear.end),
  thickness: extT,
};
const rearHallDoorSize = { width: mm(838), height: mm(1980) };
const rearHallDoor = door(
  "door-rear-hall-garden",
  rearHallRearMoved,
  sub(sub(ridgeY, newRightY), div(rearHallDoorSize.width, 2)),
  glazedBackDoor,
  rearHallDoorSize,
  { opensInto: "west", hingeAt: "north" },
);
/**
 * Outside it, the garden's wing (a soil border) is 600 mm below the rear hall, so steps come down
 * from the door's threshold at the wall's face: 150 mm risers and 300 mm goings, as the front steps
 * have, 1 m wide. Provisional: the owner has not said what is outside the door.
 */
const stepRise = sub(storeyOf(base, "storey-rear-hall").elevation, storeyOf(base, "storey-garden").elevation);
const stepRisers = Math.round(stepRise / 150);
const stepOut = mm(300 * (stepRisers - 1));
const gardenSteps = stair("stair-rear-hall-garden", "storey-rear-hall", [
  stairFlight("stair-flight-rear-hall-garden", pt(add(newRearX, stepOut), ridgeY), pt(newRearX, ridgeY), {
    width: mm(1000),
    risers: stepRisers,
  }),
]);

export default revise(base, [
  // ── Basement ──
  moveWall("wall-party-extension-basement"),
  moveOuterWall("wall-extension-rear-basement"),
  moveOuterWall("wall-extension-right-basement"),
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
  moveOuterWall("wall-extension-rear"),
  moveOuterWall("wall-extension-right"),
  // The basement stair's well (behind the spine, up to the old rear wall) stays open; the floor
  // fills the rest, behind the stair's top and beside the core.
  update("slab-rear-hall", (s: Slab) => ({
    ...s,
    outline: splice(s.outline, oldRearIn, oldRightIn, [...grownCorner, pt(oldRearIn, partyIn)]),
  })),
  update("room-rear-hall", (r: Room) => {
    const grown = splice(r.outline, oldRearIn, oldRightIn, [...grownCorner, pt(oldRearIn, partyIn)]);
    // The WC takes the widened strip on the right-wall side, so the hall's outline cuts back to the
    // old south edge along the new partition's north face.
    const withoutStrip = grown.filter((p) => !same(p, coreW, newRightIn) && !same(p, newRearIn, newRightIn));
    return {
      ...r,
      outline: splice(withoutStrip, newRearIn, partyIn, [pt(newRearIn, oldRightIn), pt(newRearIn, partyIn)]),
    };
  }),
  addTo("storey-rear-hall", { walls: [wcWall], rooms: [wcRoom], openings: [wcDoor] }),

  // ── Main half landing ──
  moveWall("wall-party-extension-main-half-landing"),
  moveOuterWall("wall-extension-rear-main-half-landing"),
  moveOuterWall("wall-extension-right-main-half-landing"),
  update("slab-main-half-landing", (s: Slab) => {
    const grown = splice(s.outline, oldRearIn, oldRightIn, grownCorner);
    return { ...s, outline: grown.filter((p) => !same(p, oldRearIn, partyIn)) };
  }),

  // ── Attic half landing ──
  // The side walls rise flat to the eaves, at the attic floor's level; the rear is the gable.
  ...["wall-party-extension-attic-half-landing", "wall-extension-right-attic-half-landing"].map((id) =>
    update(id, (w: Wall) => {
      const { profile: _profile, ...rest } = w;
      const thickness = id === "wall-extension-right-attic-half-landing" ? extT : w.thickness;
      return { ...rest, start: move(w.start), end: move(w.end), thickness, height: eaves };
    }),
  ),
  // The gable runs corner to corner, over the party wall's end as well as the right wall's, so its
  // slope comes down to the eaves on both sides rather than onto the party wall's flat top.
  replace(
    wall("wall-extension-rear-attic-half-landing", pt(newRearX, newRightY), pt(newRearX, coreD), {
      thickness: extT,
      justification: "left",
      covering: exteriorCovering,
      profile: gableProfile(newRearX, newRightY, coreD),
    }),
  ),
  // The wall at the back of the landing rises to the gable's underside and runs the room's full
  // width (user), with a door through its middle from the landing into the room behind.
  replace(backWall),
  addTo("storey-attic-half-landing", {
    openings: [backDoor, gableWindow],
    rooms: [landingRoom("room-attic-half-landing"), familyBathroom],
  }),
  moveSlab("slab-attic-half-landing-behind"),
  replace(extensionRoof),
  replace(
    gutter(
      "gutter-extension-rear",
      pt(add(add(coreW, gutterOverhang), mm(30)), extGutterY),
      pt(sub(extPipeX, div(extPipeDiameter, 2)), extGutterY),
      {
        startBase: extStartBase,
        endBase: extEndBase,
        width: extWidth,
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
      outline: p.id === "roof-attic-rear" ? cutMainRear(p.outline) : p.outline,
    })),
  })),
  // The stair's roof window, in the main slope over the extension, goes (user).
  remove("roof-window-stair-attic"),

  // ── The extension's party wall takes the house's green covering on its outside face, as the
  // extension's other outside walls do; the core's party wall stays as it is (user). With the
  // stairwell extension applied the whole back wall is green (owner, 31 December 2026): the
  // extension's rear and right walls too, not only its party side ──
  ...[
    "wall-party-extension-basement",
    "wall-party-extension",
    "wall-party-extension-main-half-landing",
    "wall-party-extension-attic-half-landing",
    "wall-extension-rear-basement",
    "wall-extension-right-basement",
    "wall-extension-rear",
    "wall-extension-right",
    "wall-extension-rear-main-half-landing",
    "wall-extension-right-main-half-landing",
    "wall-extension-right-attic-half-landing",
  ].map((id) => update(id, (w: Wall) => ({ ...w, covering: exteriorCovering }))),

  // ── The house's rear wall, where the wider extension now encloses it ──
  // From the extension's new side wall on, the core's rear wall faces into the extension, so that
  // stretch is a wall of its own with no outside covering; the rest keeps its covering and openings.
  ...(
    [
      ["wall-rear-basement", "storey-basement"],
      ["wall-rear", "storey-ground"],
      ["wall-rear-first", "storey-first-floor"],
      ["wall-rear-attic", "storey-attic"],
    ] as const
  ).flatMap(([id, storey]) => {
    const w = wallOf(base, id);
    const { covering: _covering, ...bare } = w;
    return [
      update(id, (x: Wall) => ({ ...x, end: pt(x.end.x, newRightY), covering: exteriorCovering })),
      addTo(storey, { walls: [{ ...bare, id: `${id}-inside-extension`, start: pt(w.start.x, newRightY) }] }),
    ];
  }),

  // ── The wall that separates the extension from the landing (user) ──
  // The partition across the landing's party side, with its doorway, is removed in the stair
  // separation revision (../remove-stair-separation.ts).
  addTo("storey-main-half-landing", {
    walls: [landingExtensionWall],
    openings: [landingExtensionDoor],
    rooms: [landingRoom("room-main-half-landing"), office],
  }),

  update("gutter-rear", (g: Gutter) => ({ ...g, end: pt(g.end.x, add(mainPipeY, mainPipeRadius)) })),

  // ── The main half landing's window: centred under the ridge on the longer rear wall, which starts
  // at its outside corner ──
  update("window-main-half-landing", (o: Opening) => ({
    ...o,
    // A simple four-pane cross split (user, 27 December 2026): one vertical and one horizontal bar,
    // rather than the cross-bar's two large panes or a grid of small lights.
    componentId: crossWindow.id,
    offsetAlongWall: sub(sub(ridgeY, newRightY), div(o.width, 2)),
  })),

  // ── The rear hall: a door out to the garden in place of its window (user), with steps down ──
  remove("window-rear-hall"),
  addTo("storey-rear-hall", { openings: [rearHallDoor] }),
  addTo("storey-garden", { stairs: [gardenSteps] }),

  // ── The basement's back door goes (owner, 31 December 2026) ──
  remove("door-back-basement"),
]);
