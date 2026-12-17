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
 * A soil border runs along the garden's sides: 1.5 m wide on both sides of the steps (owner,
 * 11 December 2026) and 800 mm wide down both long sides of the lawn for its full length to the
 * raised paving (owner, 11 December 2026), with the whole wing behind the extension filled to the
 * party fence (owner: the whole width of the area by the extension). The lawn is what remains
 * between the borders and the paving, so the slabs tile the garden with no overlap. `material:
 * "soil"` draws it as bare earth in the plan, the IFC and the viewer.
 *
 * Two garden sheds stand on the paving at the rear (owner, 11 December 2026). They are ordinary
 * thin walls and a flat roof plane, with no door modelled. The large shed is 4 m long by 3 m wide,
 * its long side along the rear boundary wall, in the party-fence corner 400 mm from the rear
 * boundary wall and the fence (owner: the south corner in compass terms). The small shed is 2 m
 * long by 1 m deep, set square to and leaning against the tapered end-wall boundary right beside
 * the gate (owner). Its exact position and the 2 m wall height are provisional.
 */
import {
  add,
  deg,
  div,
  m,
  mid,
  mm,
  doorway,
  pitchFrom,
  pt,
  roof,
  roofPlane,
  slab,
  slopeLength,
  sub,
  tree,
  wall,
  wallLength,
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
 * The soil border's width along the steps, measured into the garden from the patio's wall (owner,
 * 11 December 2026). It matches the steps' 1.5 m reach, so the lawn's edge lines up with their top.
 */
const gardenBorderWidth = m(1.5);
/** The border's edge in the lawn, parallel to the patio's far edge. */
const gardenBorderInnerX = add(patioOuterX, gardenBorderWidth);
/** The soil border's width down both sides of the garden, from the tapered boundary and the party fence (owner, 11 December 2026). */
const gardenSideBorderWidth = mm(800);
/** The lawn's and border's thickness, copying the patio's. */
const gardenSlabT = mm(100);

/**
 * The lawn's plan outline: the space the borders and the raised paving leave between them. The
 * border takes the tapered side, the party side, the wing behind the extension and the strips
 * beside the steps, so the lawn runs from the border's inner edges to the paving's near edge and
 * the steps' top, tiling with both without overlap. The steps' well and the cheek walls sit west
 * of its near edge, out of the lawn.
 */
const lawnOutline = [
  pt(gardenBorderInnerX, add(plotBoundaryY(gardenBorderInnerX, gardenOuterX), gardenSideBorderWidth)),
  pt(gardenPavingX, add(gardenPavingY, gardenSideBorderWidth)),
  pt(gardenPavingX, sub(coreD, gardenSideBorderWidth)),
  pt(gardenBorderInnerX, sub(coreD, gardenSideBorderWidth)),
];

export const gardenSlab: Slab = slab("slab-rear-garden", lawnOutline, {
  thickness: gardenSlabT,
  name: "Rear garden",
  material: "grass",
});

// ── Soil border ─────────────────────────────────────────────────────────────
/**
 * The border south of the steps: 1.5 m from the patio's retaining line, from the tapered boundary
 * to the steps' south cheek wall, then the 800 mm side border along the tapered boundary to the
 * paving's near edge.
 */
const gardenBorderSouthOutline = [
  pt(patioOuterX, patioTaperY),
  pt(gardenPavingX, gardenPavingY),
  pt(gardenPavingX, add(gardenPavingY, gardenSideBorderWidth)),
  pt(gardenBorderInnerX, add(plotBoundaryY(gardenBorderInnerX, gardenOuterX), gardenSideBorderWidth)),
  pt(gardenBorderInnerX, gardenStepsSouthWallY),
  pt(patioOuterX, gardenStepsSouthWallY),
];

/**
 * The border north of the steps and behind the extension: a 1.5 m strip from the steps' north cheek
 * wall up the retaining line, the 800 mm side border along the party fence to the paving's near
 * edge, and the whole wing from the extension's rear wall to the party fence.
 */
const gardenBorderOutline = [
  pt(patioOuterX, gardenStepsNorthWallY),
  pt(gardenBorderInnerX, gardenStepsNorthWallY),
  pt(gardenBorderInnerX, sub(coreD, gardenSideBorderWidth)),
  pt(gardenPavingX, sub(coreD, gardenSideBorderWidth)),
  pt(gardenPavingX, coreD),
  pt(extRearX, coreD),
  pt(extRearX, gardenWingEdgeY),
  pt(patioOuterX, gardenWingEdgeY),
];

export const gardenBorderSouth: Slab = slab("slab-rear-garden-border-south", gardenBorderSouthOutline, {
  thickness: gardenSlabT,
  name: "Rear garden border south",
  material: "soil",
});

export const gardenBorder: Slab = slab("slab-rear-garden-border", gardenBorderOutline, {
  thickness: gardenSlabT,
  name: "Rear garden border",
  material: "soil",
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
/** The gate's near jamb, measured along the boundary wall from the house's rear corner. */
const gateOffset = sub(sub(wallLength(gardenBoundaryWall), gateCornerClear), gateWidth);

/**
 * The garden gate: a small gap in the end-wall-side boundary near the garden's far corner, facing
 * out to the north (owner, 10 December 2026). It is a doorway — the opening only, with no leaf,
 * frame or swing — and runs the wall's full height, from the garden's level to the wall's top,
 * because the gate itself is not modelled. Its width and distance from the corner are provisional;
 * the owner has not measured them.
 */
export const gardenGate: Opening = doorway("gate-garden", gardenBoundaryWall, gateOffset, {
  width: gateWidth,
  height: boundaryWallHeight,
});

// ── Sheds on the paved area ─────────────────────────────────────────────────
/**
 * The sheds' owner plans — the large shed 4 m long by 3 m wide, the small one 2 m long by 1 m deep
 * — and the thin 50 mm walls and 50 mm roofs they are built from. The large shed's roof is pitched,
 * gabled over its short walls. The large shed's 400 mm spacing from the rear boundary wall and the
 * party fence is the owner's; the roof's 450 mm rise, the small shed's exact position and the 2 m
 * wall height are provisional.
 */
const largeShedLength = m(4);
const largeShedDepth = m(3);
const smallShedLength = m(2);
const smallShedDepth = m(1);
/** The large shed's clearance from the rear boundary wall and the party fence, from the owner. */
const shedCornerClear = mm(400);
const shedWallT = mm(50);
/** The walls' height above the garden floor: their bases sit in the paving's build-up. */
const shedWallHeight = add(gardenPavingRise, m(2));
const shedRoofT = mm(50);
/** How far the roofs overhang the walls. */
const shedRoofOverhang = mm(50);

/** The rear boundary wall's inner face, along x, and the large shed's outer back face 400 mm from it. */
const rearInX = sub(gardenOuterX, endWallT);
const largeShedBackX = sub(rearInX, shedCornerClear);

/**
 * The tapered boundary's exact plan length and unit vectors along it (u) and into the garden (its
 * left normal, n), so the small shed can be set square to the wall rather than to the plan axes.
 */
const boundaryPitch = pitchFrom(gardenTaper, sub(gardenOuterX, coreW));
const boundaryRun = sub(gardenOuterX, coreW);
const boundaryLength = slopeLength(boundaryRun, boundaryPitch);
const boundaryUx = boundaryRun / boundaryLength;
const boundaryUy = gardenTaper / boundaryLength;
/** A plan point `s` along the tapered boundary from the house's rear corner, `t` inside from its line. */
const boundaryPoint = (s: number, t: number) =>
  pt(mm(Math.round(coreW + s * boundaryUx - t * boundaryUy)), mm(Math.round(s * boundaryUy + t * boundaryUx)));

// The small shed: set square to the tapered end-wall boundary, its long side against the wall and
// its gate-side end at the gate's near jamb, so it leans against the wall right beside the gate.
/** Its back face stands just clear of the boundary wall's inner face, so the faces don't z-fight. */
const smallShedBackT = add(endWallT, mm(25));
const smallShedFrontT = add(smallShedBackT, smallShedDepth);
const smallShedGateEnd = gateOffset;
const smallShedHouseEnd = sub(smallShedGateEnd, smallShedLength);
const smallShedBackHouse = boundaryPoint(smallShedHouseEnd, smallShedBackT);
const smallShedBackGate = boundaryPoint(smallShedGateEnd, smallShedBackT);
const smallShedFrontGate = boundaryPoint(smallShedGateEnd, smallShedFrontT);
const smallShedFrontHouse = boundaryPoint(smallShedHouseEnd, smallShedFrontT);
/** Its four walls, their lines on the outer faces and their bodies inside. */
const smallShedWalls: Wall[] = [
  wall("wall-garden-shed-1-back", smallShedBackHouse, smallShedBackGate, {
    thickness: shedWallT,
    height: shedWallHeight,
    justification: "left",
  }),
  wall("wall-garden-shed-1-gate", smallShedBackGate, smallShedFrontGate, {
    thickness: shedWallT,
    height: shedWallHeight,
    justification: "left",
  }),
  wall("wall-garden-shed-1-front", smallShedFrontGate, smallShedFrontHouse, {
    thickness: shedWallT,
    height: shedWallHeight,
    justification: "left",
  }),
  wall("wall-garden-shed-1-house", smallShedFrontHouse, smallShedBackHouse, {
    thickness: shedWallT,
    height: shedWallHeight,
    justification: "left",
  }),
];
/**
 * Its flat roof: over the walls with a 50 mm overhang on the front and house side, flush at the
 * back where it meets the boundary wall and at the gate end, where the gate's opening leaves no
 * room to overhang.
 */
const smallShedRoof: Roof = roof(
  "roof-garden-shed-1",
  [
    roofPlane(
      "roof-garden-shed-1-plane",
      [
        boundaryPoint(sub(smallShedHouseEnd, shedRoofOverhang), smallShedBackT),
        boundaryPoint(smallShedGateEnd, smallShedBackT),
        boundaryPoint(smallShedGateEnd, add(smallShedFrontT, shedRoofOverhang)),
        boundaryPoint(sub(smallShedHouseEnd, shedRoofOverhang), add(smallShedFrontT, shedRoofOverhang)),
      ],
      {
        eaves: {
          start: boundaryPoint(smallShedGateEnd, add(smallShedFrontT, shedRoofOverhang)),
          end: boundaryPoint(sub(smallShedHouseEnd, shedRoofOverhang), add(smallShedFrontT, shedRoofOverhang)),
        },
        eavesHeight: shedWallHeight,
        pitch: deg(0),
        thickness: shedRoofT,
      },
    ),
  ],
  { name: "Garden shed 1 roof" },
);

// The large shed: 4 m long by 3 m wide in the party-fence corner. Its roof is a gable over the
// short walls: the long sides sit at the eaves, and the south and north walls rise to the ridge.
/** How far the ridge stands above the eaves; provisional, about 17 degrees over the half-depth. */
const largeShedRise = mm(450);
const largeShedRun = div(largeShedDepth, 2);
const largeShedPitch = pitchFrom(largeShedRise, largeShedRun);
const largeShedFrontX = sub(largeShedBackX, largeShedDepth);
const largeShedNorthY = sub(sub(coreD, partyFenceT), shedCornerClear);
const largeShedSouthY = sub(largeShedNorthY, largeShedLength);
const largeShedRidgeX = mid(largeShedFrontX, largeShedBackX);
/** The gable walls' top edge: eaves at either end, rising to the ridge over mid-depth. */
const largeShedGable = [
  { along: mm(0), up: shedWallHeight },
  { along: largeShedRun, up: add(shedWallHeight, largeShedRise) },
  { along: largeShedDepth, up: shedWallHeight },
];
const largeShedWalls: Wall[] = [
  wall("wall-garden-shed-2-south", pt(largeShedFrontX, largeShedSouthY), pt(largeShedBackX, largeShedSouthY), {
    thickness: shedWallT,
    justification: "left",
    profile: largeShedGable,
  }),
  wall(
    "wall-garden-shed-2-east",
    pt(largeShedBackX, add(largeShedSouthY, shedWallT)),
    pt(largeShedBackX, sub(largeShedNorthY, shedWallT)),
    { thickness: shedWallT, height: shedWallHeight, justification: "left" },
  ),
  wall("wall-garden-shed-2-north", pt(largeShedBackX, largeShedNorthY), pt(largeShedFrontX, largeShedNorthY), {
    thickness: shedWallT,
    justification: "left",
    profile: largeShedGable,
  }),
  wall(
    "wall-garden-shed-2-west",
    pt(largeShedFrontX, sub(largeShedNorthY, shedWallT)),
    pt(largeShedFrontX, add(largeShedSouthY, shedWallT)),
    { thickness: shedWallT, height: shedWallHeight, justification: "left" },
  ),
];
/**
 * Its pitched roof: one plane from each long wall's eaves up to the ridge, the two meeting along
 * it. Both overhang the eaves and the gable ends by 50 mm.
 */
const largeShedRoof: Roof = roof(
  "roof-garden-shed-2",
  [
    roofPlane(
      "roof-garden-shed-2-front",
      [
        pt(sub(largeShedFrontX, shedRoofOverhang), sub(largeShedSouthY, shedRoofOverhang)),
        pt(largeShedRidgeX, sub(largeShedSouthY, shedRoofOverhang)),
        pt(largeShedRidgeX, add(largeShedNorthY, shedRoofOverhang)),
        pt(sub(largeShedFrontX, shedRoofOverhang), add(largeShedNorthY, shedRoofOverhang)),
      ],
      {
        eaves: { start: pt(largeShedFrontX, largeShedNorthY), end: pt(largeShedFrontX, largeShedSouthY) },
        eavesHeight: shedWallHeight,
        pitch: largeShedPitch,
        thickness: shedRoofT,
      },
    ),
    roofPlane(
      "roof-garden-shed-2-back",
      [
        pt(largeShedRidgeX, sub(largeShedSouthY, shedRoofOverhang)),
        pt(add(largeShedBackX, shedRoofOverhang), sub(largeShedSouthY, shedRoofOverhang)),
        pt(add(largeShedBackX, shedRoofOverhang), add(largeShedNorthY, shedRoofOverhang)),
        pt(largeShedRidgeX, add(largeShedNorthY, shedRoofOverhang)),
      ],
      {
        eaves: { start: pt(largeShedBackX, largeShedSouthY), end: pt(largeShedBackX, largeShedNorthY) },
        eavesHeight: shedWallHeight,
        pitch: largeShedPitch,
        thickness: shedRoofT,
      },
    ),
  ],
  { name: "Garden shed 2 roof" },
);

export const garden: Storey = {
  id: "storey-garden",
  name: "Rear garden",
  elevation: gardenTop,
  walls: [gardenBoundaryWall, gardenRearBoundaryWall, gardenPartyFence, ...smallShedWalls, ...largeShedWalls],
  openings: [gardenGate],
  slabs: [gardenSlab, gardenBorder, gardenBorderSouth, gardenPaving],
  rooms: [],
  roofs: [smallShedRoof, largeShedRoof],
  // Proof of concept: one of each crown form, in the lawn.
  trees: [
    tree(
      "tree-palm",
      "palm",
      pt(add(patioOuterX, m(6)), div(add(plotBoundaryY(add(patioOuterX, m(6)), gardenOuterX), coreD), 2)),
      {
        trunkDiameter: mm(350),
        trunkHeight: m(5),
        height: m(6.5),
        canopyDiameter: m(4.5),
      },
    ),
    tree(
      "tree-cordyline",
      "cordyline",
      pt(add(patioOuterX, m(2.5)), mid(plotBoundaryY(add(patioOuterX, m(2.5)), gardenOuterX), coreD)),
      {
        trunkDiameter: mm(500),
        trunkHeight: m(7),
        height: m(9),
        canopyDiameter: m(7.5),
      },
    ),
    tree("tree-round", "round", pt(add(patioOuterX, m(3.5)), sub(coreD, m(2.2))), {
      trunkDiameter: mm(300),
      trunkHeight: m(2),
      height: m(5),
      canopyDiameter: m(3.5),
    }),
    tree(
      "tree-conical",
      "conical",
      pt(add(patioOuterX, m(3.5)), add(plotBoundaryY(add(patioOuterX, m(3.5)), gardenOuterX), m(2.2))),
      {
        trunkDiameter: mm(250),
        trunkHeight: m(1),
        height: m(4.5),
        canopyDiameter: m(2.5),
      },
    ),
  ],
};
