/**
 * Williamson Street, the bathroom moved into bedroom 2, then a stair to the attic: a nested revision
 * of bathroom-into-bedroom-2. The move leaves the old bathroom empty (the parent calls it a study);
 * this opens it up into the landing and puts a new stair to the attic over the existing one.
 *
 *            plan north (party wall)
 *   +-----------------------------------------+
 *   | new stair  ▸ ▸ ▸ ▸ ▸ ▸ ▸ ▸ ▸ attic   |  landing
 *   | (over the existing one)                 |
 *   +----------- railing ---------------------+
 *   |                                         |
 *   |       landing (the old study)           |
 *   +------+-------+---------+                |
 *   |store | store | airing  |                |
 *   +------+-------+---------+----------------+
 *   rear wall          the new bathroom (bedroom 2)
 *
 * - The old bathroom's wall to the stairwell comes down, and so does its front wall onto the landing,
 *   from the new bathroom's wall to the stairwell. The short return beside the bathroom's door stays.
 *   The old study, the landing and the stair head become one landing.
 * - The airing cupboard, with the boiler, moves to the new bathroom's wall, in the corner by the
 *   door's return. The same 700 × 600 mm inside, its door onto the landing.
 * - Two storage cupboards fill the rest of that wall, from the airing cupboard to the rear wall, the
 *   same 600 mm deep, behind one front wall that follows the rear slope's ceiling.
 * - The new stair is the existing one lifted a floor: three winders at the rear wall, stepped on
 *   from the landing walking north, then a straight flight climbing east, ten risers over the
 *   existing flight, to the attic. 13 risers of 223 mm over the 2900 mm to the attic floor.
 *   Standing on the existing flight, the new one is about 2.7 m overhead.
 * - The attic floor is opened over the stair: its rear-north corner, behind the stair's head. The
 *   rear slope closes most of the opening's side; a short railing guards the rest.
 * - A railing runs along the stairwell's edge on the first floor, beside the new flight, where the
 *   wall was. The winders' side is left open: that is where the stair is stepped onto.
 * - The roof window that lit the old bathroom would straddle the cupboards' front wall, so it moves
 *   north to light the landing.
 *
 * NOT SOLVED: headroom. The stair climbs toward the ridge, but the rear slope rises more slowly than
 * it does, so the clear height over the flight drops from about 2.25 m at the winders to about
 * 1.15 m at the top, well under the 2 m a stair needs (1.9 m for a loft conversion). Making it
 * usable needs a rear dormer or a raised roof over the stair, which the schema cannot model yet.
 *
 * Positions and sizes are ESTIMATES.
 */
import {
  add,
  addTo,
  divRound,
  door,
  face,
  mid,
  mm,
  pt,
  railing,
  rectRoom,
  remove,
  revise,
  runFor,
  slopeLength,
  stair,
  stairFlight,
  stairWinder,
  storeyOf,
  sub,
  update,
  wall,
  wallOf,
  type RoofWindow,
  type Room,
  type Slab,
  type Wall,
} from "../../../../../src/backend/model/index.js";
import { atticFloorRearX, rearCeilingX, rearPitch } from "../../../attic/roof.js";
import { internalDoor } from "../../../components.js";
import { underRearSlope } from "../../../first/walls.js";
import {
  ceilingH,
  cupboardT,
  flightRisers,
  northIn,
  northOut,
  stairSouthY,
  stairTopX,
  stairW,
  winderEastX,
  winderRisers,
} from "../../../shared.js";
import parent from "../index.js";

// Every element this changes is read from the parent or changed with update, never rebuilt from the
// base model's modules, so a change the parent makes to it is kept. The base's modules give only
// named dimensions and helpers.
const rear = wallOf(parent, "wall-first-rear");
const cross = wallOf(parent, "wall-first-cross");
const bed2Bath = wallOf(parent, "wall-first-bed2-bath");
const bed2Lower = wallOf(parent, "wall-first-bed2-landing");
const bathFront = wallOf(parent, "wall-first-bath-front");
const attic = storeyOf(parent, "storey-attic");

const rearIn = face(rear, "east");
const crossW = face(cross, "west");
/** The new bathroom's wall: the cupboards stand against its north face. */
const bathWallN = face(bed2Bath, "north");
/** The landing side of the old bathroom's front wall, and of the door's return that stays. */
const returnE = face(bathFront, "east");
const halfT = divRound(cupboardT, 2);

// ── The old bathroom's walls ─────────────────────────────────────────────────────────────────
/** The door's return, now stopping at the new bathroom's wall. */
const bathReturn = update("wall-first-bath-front", (w: Wall) => ({ ...w, end: pt(w.end.x, bathWallN) }));

// ── Cupboards along the new bathroom's wall (stud walls, as the airing cupboard was) ──────────
const cupboardDepth = mm(600);
const airingW = mm(700);
const cupboardsS = add(bathWallN, cupboardDepth); // the inside face of their front wall
const frontY = add(cupboardsS, halfT);
const cupboardsN = add(cupboardsS, cupboardT); // the landing side of their front wall
const airingEastX = sub(returnE, halfT); // flush with the return on the landing side
const airingWestX = sub(sub(airingEastX, cupboardT), airingW); // centreline: 700 clear inside
const storeDividerX = mid(rearIn, sub(airingWestX, halfT));

const side = (id: string, x: number) =>
  wall(id, pt(mm(x), bathWallN), pt(mm(x), cupboardsS), { thickness: cupboardT, height: ceilingH });
/** The cupboards' front, from the rear wall to the return, its top following the rear slope's ceiling. */
const cupboardsFront = underRearSlope("wall-first-cupboards-front", pt(rearIn, frontY), pt(returnE, frontY), cupboardT);
const airingEast = side("wall-first-airing-east", airingEastX);
const airingWest = side("wall-first-airing-west", airingWestX);
const storeDivider = side("wall-first-store-divider", storeDividerX);

const insides = {
  store1: [rearIn, sub(storeDividerX, halfT)],
  store2: [add(storeDividerX, halfT), sub(airingWestX, halfT)],
  airing: [add(airingWestX, halfT), sub(airingEastX, halfT)],
} as const;
/** A door centred on a cupboard's inside, opening onto the landing. */
const cupboardDoor = (id: string, [west, east]: readonly [number, number], width: number) =>
  door(
    id,
    cupboardsFront,
    mm((west + east) / 2 - width / 2 - rearIn),
    internalDoor,
    { width: mm(width), height: mm(1980) },
    { opensInto: "north", hingeAt: "west" },
  );

const cupboardRoom = (id: string, name: string, [west, east]: readonly [number, number]) =>
  rectRoom(id, name, { west: mm(west), east: mm(east), south: bathWallN, north: cupboardsS });

// ── The new stair, over the existing one ────────────────────────────────────────────────────
const pivot = pt(winderEastX, stairSouthY);
const entry = pt(rearIn, stairSouthY);
const lineY = mid(stairSouthY, northIn);
const atticStair = stair("stair-attic", attic, [
  stairWinder("stair-attic-winder", [entry, pivot, pt(winderEastX, northIn), pt(rearIn, northIn)], {
    pivot,
    entry,
    risers: winderRisers,
  }),
  stairFlight("stair-attic-flight", pt(winderEastX, lineY), pt(stairTopX, lineY), {
    width: stairW,
    risers: flightRisers,
  }),
]);

const guard = mm(900);
/** Along the stairwell's edge, beside the new flight, from its winders to the stair head. */
const wellRailing = railing("railing-first-stairwell", pt(winderEastX, stairSouthY), pt(stairTopX, stairSouthY), {
  height: guard,
});
/** In the attic, along the opening's side, from where the rear slope is high enough to stand a railing under. */
const atticRailingFrom = mm(Math.ceil(atticFloorRearX + runFor(guard + 100, rearPitch)));
const atticRailing = railing("railing-attic-stair", pt(atticRailingFrom, stairSouthY), pt(stairTopX, stairSouthY), {
  height: guard,
});

/** The attic floor, with its rear-north corner open over the stair. */
const openSlab = update("slab-attic", (slab: Slab) => ({
  ...slab,
  outline: [
    ...slab.outline.slice(0, 3),
    pt(stairTopX, northIn),
    pt(stairTopX, stairSouthY),
    pt(atticFloorRearX, stairSouthY),
  ],
}));

// ── The landing, now taking in the old study ────────────────────────────────────────────────
const landing = update("room-landing", (r: Room) => ({
  ...r,
  outline: [
    pt(returnE, face(bed2Lower, "north")),
    pt(crossW, face(bed2Lower, "north")),
    pt(crossW, northIn),
    pt(stairTopX, northIn),
    pt(stairTopX, stairSouthY),
    pt(rearIn, stairSouthY),
    pt(rearIn, cupboardsN),
    pt(returnE, cupboardsN),
  ],
}));

// ── The roof window, moved north off the cupboards to light the landing ──────────────────────
const onSlope = (x: number) => slopeLength(x, rearPitch);
const landingWindowY = mid(cupboardsN, stairSouthY);
/** The parent's window, its plane, design and size kept, moved and renamed. */
const landingRoofWindow = update("roof-window-bathroom", (w: RoofWindow) => ({
  ...w,
  name: "Landing roof window",
  offsetAlongEaves: mm(Math.round(northOut - landingWindowY - w.width / 2)),
  offsetUpSlope: mm(Math.round((onSlope(rearIn) + onSlope(rearCeilingX)) / 2 - w.height / 2)),
}));

export default revise(parent, [
  // The old bathroom's walls to the stairwell and the landing, its door, and the airing cupboard.
  remove(
    "wall-first-bath-north",
    "door-bath",
    "wall-first-cupboard-west",
    "wall-first-cupboard-south",
    "door-cupboard",
    "room-bathroom",
  ),
  bathReturn,
  landing,
  update("room-airing-cupboard", (r: Room) => ({
    ...r,
    name: "Airing",
    outline: cupboardRoom(r.id, "Airing", insides.airing).outline,
  })),
  addTo("storey-first", {
    walls: [cupboardsFront, airingEast, airingWest, storeDivider],
    openings: [
      cupboardDoor("door-store-1", insides.store1, 600),
      cupboardDoor("door-store-2", insides.store2, 600),
      cupboardDoor("door-airing-cupboard", insides.airing, 500),
    ],
    rooms: [
      cupboardRoom("room-store-1", "Store", insides.store1),
      cupboardRoom("room-store-2", "Store", insides.store2),
    ],
    stairs: [atticStair],
    railings: [wellRailing],
  }),
  openSlab,
  landingRoofWindow,
  addTo("storey-attic", { railings: [atticRailing] }),
]);
