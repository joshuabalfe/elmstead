/**
 * Elmstead basement, traced from the owner's basement plan (first pass). It sits below the ground
 * floor at a provisional level (see ../shared.ts); the external walls stack on the shared runs.
 *
 *   +----------------------------+--------+   party wall
 *   |  Hallway        |          | rear   |
 *   +--------------+  |  Garden  | hall   |
 *   | Guest (left) |  |  Room    |(stair) |
 *   +--------------+  |          +--------+
 *   | Guest (right)|Sh|          |
 *   +--------------+--+----------+   end wall
 *
 * The internal stair flight in the extension climbs to the rear hall; the well it climbs through is
 * left open in the rear-hall floor above. The basement slab is solid here. It projects 900 mm
 * beyond the front wall, out to the pavement edge. An external stair at the front-right corner
 * climbs from that path to the street: six steps, a 900 mm square top landing, and a final rise onto
 * the pavement. The front-wall piers and the shower-room end-wall thickening await the eye check.
 *
 * The rear patio (./patio.ts) is the outside space on this storey; the garden beyond it is its own
 * storey (../garden.ts). Steps up to the garden climb through the patio's garden-side retaining
 * wall from the paving (./patio.ts).
 */
import {
  add,
  mm,
  pt,
  scale,
  slab,
  stair,
  stairFlight,
  stairLanding,
  sub,
  wall,
  type Storey,
} from "../../../src/backend/model/index.js";
import {
  basementFloor,
  coreD,
  coreW,
  extRearX,
  extRightY,
  frontStepGoing,
  frontStepRiser,
  frontStepRisers,
  streetFloor,
} from "../shared.js";
import { street } from "../street.js";
import { openings } from "./openings.js";
import { gardenSteps, patio, patioRetainingWalls } from "./patio.js";
import { rooms } from "./rooms.js";
import { basementStairRailings, internalStair } from "./stair.js";
import { walls } from "./walls.js";

// Six steps climb towards the end wall along the external path to a 900 mm square top landing at
// the front-right corner, one riser below the street. The final rise steps towards the front
// through the railing gap onto the pavement. The landing fills the corner square between the path
// and the building.
const externalStairWidth = mm(900);
const externalStairCentreX = mm(-450);
const externalStairBottomY = add(externalStairWidth, scale(frontStepGoing, 5)); // landing depth + five goings
// The stair is solid, as masonry steps are: the flight is filled under its treads, and the landing is a block
// as deep as its top is high above the basement floor (six of the stair's seven risers), so there is no void
// under either. The flight stops a riser short of the landing, which supplies the last riser.
const externalStairRiser = (streetFloor.elevation - basementFloor.elevation) / 7;
const externalLandingThickness = mm(Math.ceil(externalStairRiser * 6));
const externalStair: ReturnType<typeof stair> = stair("stair-basement-external", street, [
  stairFlight(
    "stair-flight-basement-external",
    pt(externalStairCentreX, externalStairBottomY),
    pt(externalStairCentreX, externalStairWidth),
    { width: externalStairWidth, risers: 6, solid: true },
  ),
  stairLanding(
    "stair-landing-basement-external",
    [
      pt(sub(mm(0), externalStairWidth), mm(0)),
      pt(mm(0), mm(0)),
      pt(mm(0), externalStairWidth),
      pt(sub(mm(0), externalStairWidth), externalStairWidth),
    ],
    { thickness: externalLandingThickness },
  ),
]);

/**
 * The front steps up to the door bridge the basement's front strip, which runs on under them from the external
 * stair at the end wall. At the party-wall end the strip stops at the party line, where this house's neighbour's
 * own strip begins. A thin wall across it, inside the party line, closes the gap under the steps there: it
 * rises from the basement's floor to just under each tread, in three flat-topped lengths, so its top steps up
 * with the steps. The steps are a hollow waist, so a wall that stopped at street level would leave their side
 * open above it. Each length stands 10 mm below its tread, so the two do not share a face.
 */
const stepRiser = frontStepRiser;
const stepsStart = sub(mm(0), scale(frontStepGoing, frontStepRisers - 1));
const stripEndWalls = Array.from({ length: frontStepRisers - 1 }, (_, i) =>
  wall(
    `wall-front-strip-party-end-${i + 1}`,
    pt(add(stepsStart, scale(frontStepGoing, i)), sub(coreD, mm(55))),
    pt(add(stepsStart, scale(frontStepGoing, i + 1)), sub(coreD, mm(55))),
    {
      thickness: mm(100),
      // The street's height above the basement floor, plus the treads climbed so far, less the 10 mm.
      height: sub(add(sub(streetFloor.elevation, basementFloor.elevation), scale(stepRiser, i + 1)), mm(10)),
      justification: "centre",
    },
  ),
);

/**
 * The external stair's top landing is one riser below the street, so at its end-wall edge the strip would show a
 * riser-high drop to the pavement. A thin wall across the strip's south end, inside the strip's outline and over the
 * landing's south edge, closes it: from the basement's floor up to the street. It stands 10 mm back from the end
 * wall's outer face, since a wall flush with that face would carry the end wall's covering 800 mm out over itself,
 * past the corner. It stops 15 mm short of the house's front face, where that covering wraps the end wall's end: a
 * wall reaching the corner would stop the wrap and leave the end face bare.
 */
const stripSouthEndWall = wall("wall-front-strip-south-end", pt(mm(-900), mm(60)), pt(mm(-15), mm(60)), {
  thickness: mm(100),
  height: sub(streetFloor.elevation, basementFloor.elevation),
  justification: "centre",
});

export const basement: Storey = {
  id: "storey-basement",
  name: "Basement",
  elevation: basementFloor.elevation,
  walls: [...walls, ...patioRetainingWalls, ...stripEndWalls, stripSouthEndWall],
  openings,
  slabs: [
    slab(
      "slab-basement",
      [
        pt(mm(-900), mm(0)),
        pt(coreW, mm(0)),
        pt(coreW, extRightY),
        pt(extRearX, extRightY),
        pt(extRearX, coreD),
        pt(mm(-900), coreD),
      ],
      { thickness: mm(150), name: "Basement slab" },
    ),
    patio,
  ],
  rooms,
  stairs: [externalStair, internalStair, gardenSteps],
  railings: basementStairRailings,
};
