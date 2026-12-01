/**
 * Williamson Street: dimensions every floor shares — the outline, wall thicknesses and floor levels.
 *
 * Orientation. Plan axes are true compass axes: x is east, y is north, in mm. The front faces
 * (almost) due east onto Williamson Street, so the front wall is plan east and the rear, onto the
 * yard and garden, is plan west. The party walls are plan south and plan north; the hall and
 * stair are on the north side. The origin is the outside south-west corner of the main house
 * (rear wall × south party wall). The single-storey kitchen outrigger sits behind the house on the
 * north side, so its x is negative.
 *
 * Where the numbers come from:
 *   - room sizes: the agent's listing (Zoopla), internal and rounded: PROVISIONAL
 *   - layout (which room is where, door and window positions, the stair): traced from the
 *     agent's floorplan, which is not to scale: PROVISIONAL
 *   - ceiling height 2.75 m: from the user ("around 2.75 m")
 *   - every wall thickness, the floor structure, door and window sizes and sill heights: ESTIMATES
 *
 * Where the listing and the floorplan disagree, the listing's measured room sizes win and the
 * floorplan gives the layout. The internal width, 4.83 m, is the listing's front bedrooms plus the
 * wall between them (2.8 + 0.1 + 1.93); the living room plus a 1.03 m hall gives the same.
 */
import { add, m, mm, type Mm } from "../../src/backend/model/index.js";

// ── Construction (all ESTIMATES: none is given by the listing or the floorplan) ─────────────
export const frontT = mm(450); // front wall: rendered stone, as is usual for a Pembroke terrace
export const rearT = mm(450); // rear wall of the main house: stone
export const partyT = mm(300); // party walls, full thickness (shared with the neighbours)
export const kitchenT = mm(225); // the kitchen outrigger's external wall to the yard
export const partT = mm(100); // internal partitions
export const cupboardT = mm(80); // airing-cupboard stud walls

// ── Room sizes (listing, PROVISIONAL) ───────────────────────────────────────────────────────
export const internalW = mm(4830); // party face to party face: 2.8 + 0.1 + 1.93 (front bedrooms)
export const rearRoomD = mm(3430); // dining room 3.4 m / bedroom 2 3.43 m, rear wall to cross wall
export const frontRoomD = mm(3580); // living room / bedroom 1, 3.58 m, cross wall to front wall
export const kitchenD = mm(3350); // kitchen 3.35 m, out from the main rear wall
export const kitchenW = mm(2620); // kitchen 2.62 m, from the north party wall
/** Living room width 3.7 m (listing), so the hall is 1.03 m. */
export const livingW = mm(3700);

// ── Outline (derived) ───────────────────────────────────────────────────────────────────────
export const southIn = partyT; // inside face of the south party wall
export const northIn = add(southIn, internalW); // inside face of the north party wall
export const northOut = add(northIn, partyT);
export const rearIn = rearT; // inside face of the rear wall
export const crossX = add(add(rearIn, rearRoomD), mm(50)); // centreline of the cross wall (100 mm)
export const frontIn = add(add(rearIn, rearRoomD), add(partT, frontRoomD)); // inside face of the front wall
export const frontOut = add(frontIn, frontT);
export const kitchenIn = mm(-kitchenD); // inside face of the kitchen's rear (west) wall
export const kitchenOut = mm(kitchenIn - kitchenT);
export const kitchenSouthIn = mm(northIn - kitchenW); // inside face of the kitchen's south wall
export const kitchenSouthOut = mm(kitchenSouthIn - kitchenT);

// ── Levels ──────────────────────────────────────────────────────────────────────────────────
export const ceilingH = m(2.75); // clear floor to ceiling, both floors (user: "around 2.75 m")
export const groundSlabT = mm(150); // ESTIMATE
export const firstFloorStructure = mm(200); // joists, boards and ceiling: ESTIMATE
export const groundElevation = mm(0);
export const firstElevation: Mm = add(add(groundElevation, ceilingH), firstFloorStructure); // 2950
/** The attic floor's structure: ceiling joists and boards, hanging down onto the first-floor ceiling. ESTIMATE. */
export const atticFloorStructure = mm(150);
/** The attic floor above the first floor: the first floor's ceiling plus the attic floor's structure. */
export const atticFloorH: Mm = add(ceilingH, atticFloorStructure); // 2900
export const atticElevation: Mm = add(firstElevation, atticFloorH); // 5850

// ── Stair (traced, PROVISIONAL) ─────────────────────────────────────────────────────────────
// Three winders at the foot, in the rear-north corner of the hall, then a straight flight
// climbing east to the first-floor landing.
export const stairW = mm(900);
export const stairSouthY = mm(northIn - stairW); // the stair runs against the north party wall
export const winderEastX = add(rearIn, stairW); // the winder is a 900 mm square in the corner
/**
 * Where the flight arrives on the first floor. The floorplan puts it about 2.4 m from the rear wall,
 * which leaves only 175 mm goings for ten risers; this is pushed 115 mm further forward, for 183 mm
 * goings, still steep. The real number of steps is unknown (see the reply).
 */
export const stairTopX = mm(3000);
export const winderRisers = 3; // three fan lines on the floorplan
export const flightRisers = 10; // ESTIMATE: 13 risers of 227 mm over the 2950 mm rise
