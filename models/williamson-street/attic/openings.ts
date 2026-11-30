/**
 * The attic's openings: the bathroom's roof window. It lights the first-floor bathroom, but it is in
 * the main roof's rear plane, and a roof window belongs to its plane's storey (./roof.ts).
 */
import { mm, roofWindow, type Opening } from "../../../src/backend/model/index.js";
import { roofWindowDesign } from "../components.js";
import { northOut, rearIn } from "../shared.js";
import { bathNorthY, bed2WallY } from "../first/walls.js";
import { rearCeilingX, rearPitch, rearPlane } from "./roof.js";

/**
 * Wholly in the sloping part of the bathroom's ceiling, as in photo 16: centred across the bathroom,
 * and centred up the slope between the rear wall's inner face and where the slope reaches the
 * first-floor ceiling. That strip is under 800 mm long on the slope, so the window is a small one.
 * ESTIMATES: its size is a common Velux one (CK02, 550 × 780), and its position. The rear plane's
 * eaves run plan south from the north party wall's outer face, along x = 0, so "along the eaves" is
 * measured south from there and "up the slope" east from the rear wall, on the slope.
 */
const size = { width: mm(550), height: mm(780) };
const onSlope = (x: number) => x / Math.cos((rearPitch * Math.PI) / 180); // plan x to length up the slope
const bathCentreY = (bed2WallY + bathNorthY) / 2;
const bathroomRoofWindow = roofWindow(
  "roof-window-bathroom",
  rearPlane,
  {
    alongEaves: mm(Math.round(northOut - bathCentreY - size.width / 2)),
    upSlope: mm(Math.round((onSlope(rearIn) + onSlope(rearCeilingX)) / 2 - size.height / 2)),
  },
  roofWindowDesign,
  size,
  { name: "Bathroom roof window" },
);

export const openings: Opening[] = [bathroomRoofWindow];
