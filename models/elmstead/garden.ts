/**
 * Elmstead's rear garden: an outdoor level behind the patio, 14 m deep and, at the house end, the
 * width of the house, with a wing at its extension corner that reaches back to the extension's rear
 * wall (a slight L).
 *
 * Provisional. The owner's garden is about 600 mm below street level at the house end and climbs
 * gradually to street level at the far end, roughly 14 m away, with steps up from the patio (owner,
 * 9 December 2026). This first pass is not that incline: at the owner's request the garden is a
 * flat plane at −1200 mm, 1.2 m below the ground floor and 600 mm below the provisional street.
 * The incline is not modelled yet; replace the plane when the garden is surveyed. The steps up from
 * the patio are modelled (see basement/patio.ts).
 *
 * The garden's near edge runs along the patio's far edge, except at the extension corner, where
 * the wing reaches the extension's rear wall, set back 300 mm from the extension's right wall so
 * the paving turns the corner behind it (owner, 10 December 2026). The basement's reduced-height
 * back door opens in the rear wall the wing meets; it moves in a separate change, so for now it
 * opens beneath this level.
 *
 * The garden is a storey of its own, ordered between the basement and the rear hall, so its level
 * is real everywhere: plan style draws each storey's floor at that storey's elevation, the IFC
 * exports the level, and the coming patio steps have a storey to climb to (a stair must name one).
 * Its slab is the storey's floor, so it has no elevationOffset. The plot boundary tapers in from
 * the house's rear corner, across the patio and the garden, to about 7.4 m at the rear boundary
 * against the core's 8.425 m (owner, 10 December 2026); the party side stays on the party line.
 * The depth and the rear width are approximate, not measured. Its 100 mm thickness copies the
 * patio's.
 *
 * The boundary wall runs the whole tapered end-wall-side boundary and then turns the garden's far
 * corner and runs the rear boundary to the party line. The patio's end wall rises from the
 * basement to the garden's level with the other retaining walls, and the garden's walls carry the
 * boundary on from there to 2.1 m above the outside ground, from the house's rear corner to the
 * garden's far corner and along the plot's rear edge.
 *
 * The garden's far end is paved across its full width, about 5 m deep (owner, 10 December 2026,
 * not measured), with lawn over the rest. The paving is a slab of the same level sharing the lawn's
 * far edge, so the two tile the garden with no overlap, and it stands about 200 mm above the lawn
 * (owner, 10 December 2026, not measured): a single step up at its near edge. The steps up from the
 * patio (see basement/patio.ts) rise into the lawn's near edge, which its outline is cut around.
 * `material: "grass"` makes the rest a modelled lawn; because the level's top is below the
 * building's ground level, the derived ground is cut over both slabs, so the drop shows in the IFC
 * and the 3D viewer. The plan draws its own sheet at the storey's elevation.
 *
 * Two garden sheds stand on the paving at the rear, their backs to the rear boundary wall and
 * their fronts facing down the garden (owner, 11 December 2026). They are ordinary thin walls and
 * a flat roof plane, with no door modelled. The large shed is 4 m long by 3 m wide, its long side
 * along the rear boundary wall, standing at the party-fence end; the small shed is in the south
 * corner, 400 mm from the boundary walls (the owner's corner placement). The small shed's
 * 2.4 × 1.8 m plan, the wall height and the spacing are provisional.
 */
import {
  add,
  deg,
  faceCrossing,
  m,
  mm,
  doorway,
  pitchFrom,
  pt,
  rectWalls,
  roof,
  roofPlane,
  slab,
  slopeLength,
  sub,
  wall,
  wallLength,
  type Mm,
  type Opening,
  type Roof,
  type Slab,
  type Storey,
  type Wall,
} from "../../src/backend/model/index.js";
import {
  endWallT,
  endWallTop,
  gardenStepsNorthWallY,
  gardenStepsSouthWallY,
  gardenStepsTopX,
  gardenWingEdgeY,
  patioOuterX,
  patioTaperY,
} from "./basement/patio.js";
import { coreD, coreW, extRearX, gardenDepth, gardenRearWidth, gardenTop, plotBoundaryY } from "./shared.js";

/** The garden's far edge, parallel to the patio's. */
export const gardenOuterX = add(patioOuterX, gardenDepth);
/** How far the end-wall-side boundary draws in over the patio and garden run. */
export const gardenTaper = sub(coreD, gardenRearWidth);

/** How deep the paving runs across the garden's rear end; the owner's about 5 m, not measured. */
const gardenPavingDepth = m(5);
/** The paving's near edge: how far in from the garden's far edge the lawn stops and the paving starts. */
const gardenPavingX = sub(gardenOuterX, gardenPavingDepth);
/** The plot boundary's plan y at the paving's near edge. */
const gardenPavingY = plotBoundaryY(gardenPavingX, gardenOuterX);

/**
 * The lawn's plan outline: from the patio's far edge, with the wing at the extension corner
 * reaching back to the extension's rear wall, stopping at the paved area across the garden's rear
 * end. The wing stops about 300 mm short of the extension's right wall, leaving the paving strip
 * there (see ../basement/patio.ts), and the end-wall-side edge follows the plot boundary the
 * patio's edge walks (shared.ts), so its near corner is already drawn in from the house's rear
 * corner by the time the garden starts. The patio steps' plan cuts a notch in the near edge, and
 * the far edge is the paving's near edge, so the slabs and the steps tile the garden without
 * overlap.
 */
const lawnOutline = [
  pt(patioOuterX, patioTaperY),
  pt(gardenPavingX, gardenPavingY),
  pt(gardenPavingX, coreD),
  pt(extRearX, coreD),
  pt(extRearX, gardenWingEdgeY),
  pt(patioOuterX, gardenWingEdgeY),
  pt(patioOuterX, gardenStepsNorthWallY),
  pt(gardenStepsTopX, gardenStepsNorthWallY),
  pt(gardenStepsTopX, gardenStepsSouthWallY),
  pt(patioOuterX, gardenStepsSouthWallY),
];

export const gardenSlab: Slab = slab("slab-rear-garden", lawnOutline, {
  thickness: mm(100),
  name: "Rear garden",
  material: "grass",
});

/**
 * The raised paved area across the garden's rear end: from the tapered end-wall-side boundary
 * across to the party line, the full width the garden has there.
 */
const gardenPavingOutline = [
  pt(gardenPavingX, gardenPavingY),
  pt(gardenOuterX, gardenTaper),
  pt(gardenOuterX, coreD),
  pt(gardenPavingX, coreD),
];

/** How far the paving stands above the lawn; about 200 mm (owner, 10 December 2026, not measured). */
export const gardenPavingRise = mm(200);

/**
 * The paving stands about 200 mm above the lawn (owner, 10 December 2026, not measured), one step
 * up at its near edge. Its 200 mm thickness runs down to the garden's level, so it reads as a solid
 * build-up on the lawn's plane rather than a floating surface.
 */
export const gardenPaving: Slab = slab("slab-rear-garden-paving", gardenPavingOutline, {
  thickness: mm(200),
  elevationOffset: gardenPavingRise,
  name: "Rear garden paving",
  material: "paving",
});

/** The boundary walls' height: from the garden's level to 2.1 m above the outside ground. */
const boundaryWallHeight = sub(endWallTop, gardenTop);

/**
 * The boundary wall along the end-wall side, from the house's rear corner to the garden's far
 * corner. It stands on the garden's level — on the patio's end wall over the patio, on the grass
 * beside the garden — and carries the boundary on up to 2.1 m above the outside ground with the
 * same thickness. Splitting the boundary at the garden's level leaves a natural edge when either
 * level is hidden.
 */
export const gardenBoundaryWall: Wall = wall("wall-garden-boundary", pt(coreW, mm(0)), pt(gardenOuterX, gardenTaper), {
  thickness: endWallT,
  height: boundaryWallHeight,
  justification: "left",
});

/**
 * The rear boundary wall: the same wall turned the garden's far corner and run along the plot's
 * rear edge from (gardenOuterX, gardenTaper) to the party line, so the wall encloses the garden's
 * far and end-wall sides. Its line is the plot boundary and its body stands on the grass inside
 * the garden.
 */
export const gardenRearBoundaryWall: Wall = wall(
  "wall-garden-rear-boundary",
  pt(gardenOuterX, gardenTaper),
  pt(gardenOuterX, coreD),
  { thickness: endWallT, height: boundaryWallHeight, justification: "left" },
);

/** The party garden fence's thickness and height; provisional, not measured. */
const partyFenceT = mm(50);
const partyFenceHeight = m(1.8);

/**
 * The party garden fence, modelled as a thin wall: the model has no fence type and IFC4 has no
 * IfcFence, so it exports as a wall. It runs the party boundary from the extension's rear corner
 * to the garden's far corner, with its face on the party line and its body inside the plot, and
 * stands 1.8 m above the garden. Its thickness and height are provisional; the owner has not
 * measured them.
 */
export const gardenPartyFence: Wall = wall("wall-garden-party-fence", pt(extRearX, coreD), pt(gardenOuterX, coreD), {
  thickness: partyFenceT,
  height: partyFenceHeight,
  justification: "right",
});

/** The garden gate's width; provisional, not measured. */
const gateWidth = mm(900);
/** The wall left between the gate and the garden's far corner; provisional, not measured. */
const gateCornerClear = mm(300);

/**
 * The garden gate: a small gap in the end-wall-side boundary near the garden's far corner, facing
 * out to the north (owner, 10 December 2026). It is a doorway — the opening only, with no leaf,
 * frame or swing — and runs the wall's full height, from the garden's level to the wall's top,
 * because the gate itself is not modelled. Its width and distance from the corner are provisional;
 * the owner has not measured them.
 */
export const gardenGate: Opening = doorway(
  "gate-garden",
  gardenBoundaryWall,
  sub(sub(wallLength(gardenBoundaryWall), gateCornerClear), gateWidth),
  { width: gateWidth, height: boundaryWallHeight },
);

// ── Sheds on the paved area ─────────────────────────────────────────────────
/**
 * The small shed's provisional plan, 2.4 m across by 1.8 m deep, and the thin 50 mm walls and roof
 * both sheds are built from. The large shed's 4 x 3 m plan is the owner's (11 December 2026), as is
 * the corner shed's 400 mm clearance to the boundary walls; the small shed and the 2 m wall height
 * are provisional.
 */
const smallShedWidth = m(2.4);
const smallShedDepth = m(1.8);
const largeShedLength = m(4);
const largeShedDepth = m(3);
/** Clearance from the boundary walls to the shed in the south corner, from the owner. */
const shedCornerClear = mm(400);
const shedWallT = mm(50);
/** The walls' height above the garden floor: their bases sit in the paving's build-up. */
const shedWallHeight = add(gardenPavingRise, m(2));
const shedRoofT = mm(50);
/** How far the roof overhangs the walls on its three free sides. */
const shedRoofOverhang = mm(50);
/** How far the party-end shed stands off the fence: clear of its roof overhang plus a 25 mm gap. */
const partyShedFenceClear = add(shedRoofOverhang, mm(25));
/** How far the party-end shed's back stands off the rear boundary wall's inner face, so faces don't z-fight. */
const partyShedSetback = mm(25);

/** The rear boundary wall's inner face, along x. */
const rearInX = sub(gardenOuterX, endWallT);
/** The corner shed's outer back face: 400 mm from the rear boundary wall (owner). */
const cornerShedBackX = sub(rearInX, shedCornerClear);
/** The party-end shed's outer back face. */
const partyShedBackX = sub(rearInX, partyShedSetback);
/** The tapered boundary's plan pitch, so the corner shed's 400 mm step off its face is perpendicular. */
const boundaryPitch = pitchFrom(gardenTaper, sub(gardenOuterX, coreW));
/** Where the tapered boundary wall's inner face crosses the corner shed's back line. */
const cornerShedCorner = faceCrossing(gardenBoundaryWall, "left", "x", cornerShedBackX);

/**
 * One shed: four thin walls whose outer faces are its plan rectangle, standing on the paving with
 * their bases in its build-up, and a flat roof plane at their tops. `southY` is the outer south
 * face, `width` the outer size along y, `depth` the outer size along x and `backX` the outer back
 * face; the roof overhangs the three free sides and stops flush with the back.
 */
function gardenShed(n: number, southY: Mm, width: Mm, depth: Mm, backX: Mm): { walls: Wall[]; roof: Roof } {
  const frontX = sub(backX, depth);
  const walls = rectWalls(`wall-garden-shed-${n}`, pt(frontX, southY), depth, width, {
    thickness: shedWallT,
    height: shedWallHeight,
  });
  const roofFrontX = sub(frontX, shedRoofOverhang);
  const roofSouthY = sub(southY, shedRoofOverhang);
  const roofNorthY = add(add(southY, width), shedRoofOverhang);
  return {
    walls: [walls.south, walls.east, walls.north, walls.west],
    roof: roof(
      `roof-garden-shed-${n}`,
      [
        roofPlane(
          `roof-garden-shed-${n}-plane`,
          [pt(roofFrontX, roofSouthY), pt(backX, roofSouthY), pt(backX, roofNorthY), pt(roofFrontX, roofNorthY)],
          {
            eaves: { start: pt(roofFrontX, roofNorthY), end: pt(roofFrontX, roofSouthY) },
            eavesHeight: shedWallHeight,
            pitch: deg(0),
            thickness: shedRoofT,
          },
        ),
      ],
      { name: `Garden shed ${n} roof` },
    ),
  };
}

/**
 * The small shed, in the south corner: 400 mm from both boundary walls. Its south face steps
 * 400 mm perpendicular off the tapered wall's inner face at its nearest (back) corner, so the gap
 * grows slightly along the side.
 */
const cornerShedSouthY = add(cornerShedCorner.y, mm(Math.round(slopeLength(shedCornerClear, boundaryPitch))));
const cornerShed = gardenShed(1, cornerShedSouthY, smallShedWidth, smallShedDepth, cornerShedBackX);
/** The large shed at the party end: its north face clears the fence by its roof overhang and 25 mm. */
const partyShedNorthY = sub(sub(coreD, partyFenceT), partyShedFenceClear);
const partyShed = gardenShed(2, sub(partyShedNorthY, largeShedLength), largeShedLength, largeShedDepth, partyShedBackX);

export const garden: Storey = {
  id: "storey-garden",
  name: "Rear garden",
  elevation: gardenTop,
  walls: [gardenBoundaryWall, gardenRearBoundaryWall, gardenPartyFence, ...cornerShed.walls, ...partyShed.walls],
  openings: [gardenGate],
  slabs: [gardenSlab, gardenPaving],
  rooms: [],
  roofs: [cornerShed.roof, partyShed.roof],
};
