/**
 * The front parapet gutter. It runs inside the 1000 mm parapet along the front of the house, in the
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
import { roofAt } from "../extension.js";
import {
  atticFloor,
  atticHalfLanding,
  atticRearEaves,
  atticSlopes,
  basementFloor,
  coreD,
  coreW,
  extRearX,
  extRightY,
  frontT,
  gutterOverhang,
} from "../shared.js";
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

/**
 * The rear gutter: a hung gutter along the main rear slope's eaves, outside the roof (no hole, so no
 * `outletId`). The slope runs 150 mm past the rear wall, from the end wall to the extension (./roof.ts);
 * the gutter sits under that edge with its inner half beneath the slope, and falls the whole 5.8 m to
 * the internal corner against the extension's right wall, where a downpipe drops to the ground. The
 * extension's own roof eaves (../extension.ts) has its own gutter, below.
 *
 * Provisional, like the front: a 115 mm channel and a 68 mm pipe (the usual domestic sizes), the
 * gutter's top 14 mm below the slope's underside at its edge (about 84 mm above the attic floor,
 * the slope bearing on the 200 mm wall plate).
 */
const rearWidth = mm(115);
const rearDepth = mm(70);
/** The rear slope's underside at its outer edge, the gutter overhang past the rear eaves. */
const rearEdgeUnderside = Math.round(
  atticRearEaves.height - (gutterOverhang * atticSlopes.rear.rise) / atticSlopes.rear.run,
);
const rearStartBase = mm(rearEdgeUnderside - 14 - rearDepth); // the high end's underside
const rearEndBase = sub(rearStartBase, mm(20)); // 20 mm of fall over the run
const rearPipeDiameter = mm(68);
/** The channel's centre line: the slope's edge plus a little, so the edge overhangs its inner half. */
const rearX = add(add(coreW, gutterOverhang), mm(20));
/** The pipe stands a bracket's depth (30 mm) off the extension's right wall face (y = extRightY). */
const rearPipeY = sub(extRightY, add(div(rearPipeDiameter, 2), mm(30)));

export const rearGutter = gutter(
  "gutter-rear",
  pt(rearX, mm(50)),
  pt(rearX, add(rearPipeY, div(rearPipeDiameter, 2))),
  {
    startBase: rearStartBase,
    endBase: rearEndBase,
    width: rearWidth,
    depth: rearDepth,
    thickness: mm(3),
    name: "Rear gutter",
  },
);

/** On the ground floor, in its heights; it runs down past the ground to the basement floor (owner). */
export const rearDownpipe = downpipe("downpipe-rear", pt(rearX, rearPipeY), {
  top: add(atticFloor.elevation, add(rearEndBase, mm(3))),
  bottom: basementFloor.elevation,
  diameter: rearPipeDiameter,
  thickness: mm(2),
  name: "Rear downpipe",
});

/**
 * The extension gutter: a small hung gutter along the extension roof's rear eaves (../extension.ts),
 * under the slope's edge, 150 mm past the rear wall. It falls south along the 2.5 m eaves to the
 * extension's south end, where a downpipe stands just round the corner, in line with the gutter and
 * clear of the extension's right wall face, and drops to the basement floor. Its heights are relative to the attic half landing, the storey that carries the roof.
 *
 * Provisional: a 100 mm channel and a 50 mm pipe, its top 14 mm below the slope's underside at the edge.
 */
const extWidth = mm(100);
const extDepth = mm(55);
const extPipeDiameter = mm(50);
const extX = add(add(extRearX, gutterOverhang), mm(20));
const extEndBase = sub(roofAt(add(extRearX, gutterOverhang)), add(mm(14), extDepth));
const extStartBase = add(extEndBase, mm(10)); // 10 mm of fall over the run, towards the south
/** The pipe stands a bracket's depth (30 mm) off the right wall's face (y = extRightY), as the main rear pipe does. */
const extPipeY = sub(extRightY, add(div(extPipeDiameter, 2), mm(30)));

export const extensionGutter = gutter(
  "gutter-extension-rear",
  pt(extX, sub(coreD, mm(50))),
  pt(extX, add(extPipeY, div(extPipeDiameter, 2))),
  {
    startBase: extStartBase,
    endBase: extEndBase,
    width: extWidth,
    depth: extDepth,
    thickness: mm(3),
    name: "Extension gutter",
  },
);

/** On the ground floor, in its heights; it runs down past the ground to the basement floor. */
export const extensionDownpipe = downpipe("downpipe-extension-rear", pt(extX, extPipeY), {
  top: add(atticHalfLanding.elevation, add(extEndBase, mm(3))),
  bottom: basementFloor.elevation,
  diameter: extPipeDiameter,
  thickness: mm(2),
  name: "Extension downpipe",
});
