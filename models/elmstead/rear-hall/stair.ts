/**
 * The four straight steps from the lobby down to the rear hall, in the straight hall south of the
 * stair spine. The flight's bottom is on the rear-hall floor and its top is the ground floor's edge;
 * four 150 mm risers over 600 mm, the building's ground level. Their plan position is provisional.
 */
import { face, mid, pt, stair, stairFlight, type Stair } from "../../../src/backend/model/index.js";
import { bathLeft, spine } from "../ground/walls.js";
import { stepsBottomX, stepsTopX, stepsWidth } from "./layout.js";

const centreY = mid(face(bathLeft, "north"), face(spine, "south"));

export const stairs: Stair[] = [
  stair(
    "stair-rear-hall",
    "storey-ground",
    [
      stairFlight("stair-flight-rear-hall", pt(stepsBottomX, centreY), pt(stepsTopX, centreY), {
        width: stepsWidth,
        risers: 4,
      }),
    ],
    { name: "Rear hall steps" },
  ),
];
