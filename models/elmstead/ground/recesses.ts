/**
 * Ground-floor recesses: the two alcoves either side of the living room's chimney breast, cut into the
 * gable (end) wall's inner face. Each is the owner's 700 mm wide, from the front wall's inner face to the
 * breast and from the breast to the living/bedroom partition, floor to ceiling. They are `alcoveDepth`
 * deep (../shared.ts), a derived depth and not one the owner measured. The first floor's dining room has
 * the same two above them (../first/recesses.ts).
 */
import { alongWall, recess, sub, type Mm } from "../../../src/backend/model/index.js";
import { alcoveDepth } from "../shared.js";
import { end, frontIn, livingBreast, partitionX, wallH } from "./walls.js";

const alcoveRecess = (id: string, name: string, from: Mm, to: Mm) =>
  recess(id, end, "north", alongWall(end, from), { name, width: sub(to, from), depth: alcoveDepth, height: wallH });

export const recesses = [
  alcoveRecess("recess-alcove-front", "Living room alcove, front of the breast", frontIn, livingBreast.front),
  alcoveRecess("recess-alcove-rear", "Living room alcove, rear of the breast", livingBreast.rear, partitionX),
];
