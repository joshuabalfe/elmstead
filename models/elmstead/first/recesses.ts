/**
 * First-floor recesses: the dining room's two alcoves, either side of the chimney breast that stands on
 * the living room's below. They are cut into the end wall's inner face at the same places and depth as
 * the living room's (../ground/recesses.ts), floor to ceiling.
 */
import { alongWall, recess, sub, type Mm } from "../../../src/backend/model/index.js";
import { alcoveDepth } from "../shared.js";
import { frontIn, livingBreast, partitionX } from "../ground/walls.js";
import { end, wallH } from "./walls.js";

const alcoveRecess = (id: string, name: string, from: Mm, to: Mm) =>
  recess(id, end, "north", alongWall(end, from), { name, width: sub(to, from), depth: alcoveDepth, height: wallH });

export const recesses = [
  alcoveRecess("recess-alcove-front-first", "Dining room alcove, front of the breast", frontIn, livingBreast.front),
  alcoveRecess("recess-alcove-rear-first", "Dining room alcove, rear of the breast", livingBreast.rear, partitionX),
];
