/**
 * The rear hall's window, in the extension's rear wall. It moved down with the room from the ground
 * floor: its sill is 800 mm above the rear hall's floor, the same 200 mm above the ground floor that
 * the ground storey had, and its head stays under the main half landing's underside.
 */
import { m, mm, window, type Opening } from "../../../src/backend/model/index.js";
import { framedWindow } from "../components/index.js";
import { extRear } from "./walls.js";

export const openings: Opening[] = [
  window("window-rear-hall", extRear, mm(700), framedWindow, { height: m(1.2), sillHeight: mm(800), width: mm(950) }),
];
