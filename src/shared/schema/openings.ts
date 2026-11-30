/**
 * Narrowing an opening to its host: a wall (doors and windows) or a roof plane (roof windows). Kept
 * apart from schema.ts, which loads zod, so the viewer can use them on types alone.
 */
import type { Opening, RoofWindow, WallOpening } from "./schema.js";

export const isWallOpening = (o: Opening): o is WallOpening => o.kind !== "roofWindow";
export const isRoofWindow = (o: Opening): o is RoofWindow => o.kind === "roofWindow";
