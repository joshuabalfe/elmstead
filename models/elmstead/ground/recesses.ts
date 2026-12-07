/**
 * Ground-floor recesses: the two alcoves either side of the living room's chimney breast, cut into the
 * gable (end) wall's inner face. Each is the owner's 700 mm wide, from the front wall's inner face to the
 * breast and from the breast to the living/bedroom partition, floor to ceiling. They are `alcoveDepth`
 * deep, back to where the wall's face was when it was modelled thin (./walls.ts), which is a derived
 * depth, not one the owner measured.
 */
import { alongWall, recess, sub } from "../../../src/backend/model/index.js";
import { alcoveDepth, end, frontIn, livingBreast, partitionX, wallH } from "./walls.js";

const alcove = (id: string, name: string, from: typeof frontIn, to: typeof frontIn) =>
  recess(id, end, "north", alongWall(end, from), { name, width: sub(to, from), depth: alcoveDepth, height: wallH });

export const recesses = [
  alcove("recess-alcove-front", "Living room alcove, front of the breast", frontIn, livingBreast.front),
  alcove("recess-alcove-rear", "Living room alcove, rear of the breast", livingBreast.rear, partitionX),
];
