/**
 * The front parapet gutter. It runs inside the 700 mm parapet along the front of the house, in the
 * valley where the front roof slope meets the parapet's back (./roof.ts), and falls to the corner
 * above the front door. There it drains out through a hole in the parapet into a downpipe, which
 * runs down the front face to the ground.
 *
 * Everything here is provisional: the owner has not measured the gutter or the pipe. The sizes are
 * a typical 120 mm box gutter and a 100 mm round pipe (owner). The gutter's base is low (owner: close to the
 * attic floor), 100 mm up, so the channel and the hole stand below the roof's underside at the
 * parapet (about 320 mm up), not on its top surface (about 565 mm). Revisit all of it with the
 * owner's measurements.
 *
 * The party wall has no parapet return (owner), so the hole can sit near the party boundary. The
 * photo shows a rainwater head under the hole and a short offset to a pipe on the boundary; the
 * model has no fittings, so the pipe stands directly under the hole, about 200 mm off the boundary.
 */
import { doorway, downpipe, gutter, mm, pt, sub, add, div } from "../../../src/backend/model/index.js";
import { atticFloor, coreD, frontT } from "../shared.js";
import { front as parapet } from "./walls.js";

const gutterWidth = mm(120);
const gutterDepth = mm(110);
const gutterThickness = mm(4);
/** The gutter's outside underside at its low (outlet) end: close to the attic floor (owner). */
const outletBase = mm(100);
/** About 1:600 over the run, so the gutter drains towards the front door's end. */
const fall = mm(12);

const holeWidth = mm(100);
const holeHeight = mm(100);
/** The hole's sill sits just above the gutter's inside floor at the outlet. */
const holeSill = add(outletBase, mm(5));
const returnClearance = mm(25);

/** Plan y of the hole's and the pipe's centreline: 225 mm in from the party wall's outer face. */
export const outletY = sub(coreD, mm(225));
/** The gutter's high end stops this far from the end-side return, which fills the first 450 mm. */
const startY = add(frontT, returnClearance);

export const parapetHole = doorway("hole-parapet-front", parapet, sub(coreD, add(outletY, div(holeWidth, 2))), {
  width: holeWidth,
  height: holeHeight,
  sillHeight: holeSill,
});

export const parapetGutter = gutter(
  "gutter-front-parapet",
  pt(add(frontT, div(gutterWidth, 2)), startY),
  pt(add(frontT, div(gutterWidth, 2)), outletY),
  {
    startBase: add(outletBase, fall),
    endBase: outletBase,
    width: gutterWidth,
    depth: gutterDepth,
    thickness: gutterThickness,
    outletId: parapetHole.id,
    name: "Front parapet gutter",
  },
);

const pipeDiameter = mm(100); // owner
/** Stood off the front face by a bracket's depth, so it is clear of the wall's body. */
const pipeStandoff = mm(30);

/** On the ground floor, which it ends on; its top is at the hole's sill, in ground-floor heights. */
export const frontDownpipe = downpipe(
  "downpipe-front",
  pt(sub(mm(0), add(div(pipeDiameter, 2), pipeStandoff)), outletY),
  {
    top: add(atticFloor.elevation, add(holeSill, mm(50))),
    bottom: mm(0),
    diameter: pipeDiameter,
    thickness: mm(2),
    outletId: parapetHole.id,
    name: "Front downpipe",
  },
);
