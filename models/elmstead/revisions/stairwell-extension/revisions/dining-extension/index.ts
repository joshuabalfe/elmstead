/**
 * The dining extension (elm-83): a two-storey infill filling the rear gap between the stairwell
 * extension's compass-north face and the house's end wall — one room behind the basement Garden
 * Room ("Patio Room", provisional name) and one above it that will eventually be the dining room.
 *
 * Only two walls per storey are new: the north wall follows the tapered plot boundary, and the
 * rear wall stands flush with the parent extension's rear face so the rear elevation reads as one
 * continuous addition. The parent's extension right walls already close the south side at every
 * level (its basement back door opens into the new basement room), and the core's rear walls close
 * the west side, keeping their measured openings as internal openings into the new rooms.
 *
 * The flat roof's top stands 100 mm below the first-floor rear window's sill (user). The roof
 * lantern is part of this revision (elm-84, owner 26 Dec 2026); furnishings are a later change;
 * the flat roof's rainwater goods are here.
 *
 * Everything existing is read from the parent via lookups: the parent's outline constants are
 * module-private, so its faces are the source of truth.
 */
import parent from "../../index.js";
import {
  add,
  addComponents,
  addTo,
  centredOn,
  COVERING_THICKNESS,
  deg,
  divRound,
  door,
  doorComponent,
  face,
  gutter,
  m,
  mm,
  pitchFrom,
  pt,
  replace,
  revise,
  roof,
  roofPlane,
  roofWindow,
  slab,
  sub,
  update,
  wall,
  wallOf,
  window,
  windowComponent,
  type Door,
  type Downpipe,
  type Roof,
  type Slab,
} from "../../../../../../src/backend/model/index.js";
import { coreW, partyT, plotBoundaryY } from "../../../../shared.js";
import { gardenOuterX } from "../../../../garden.js";
import { internalDoor } from "../../../../components/index.js";

// The parent's grown outline, read off its own walls (elmstead@stairwell-extension). The house
// and the parent carry a 15 mm covering OUTSIDE their bare faces, so their finished faces stand
// 15 mm proud of the bare line. The new walls carry no covering (their dry stone is a presentation
// material, not a covering): to meet those finished faces flush — no lip at the end-wall or rear
// junctions — the new outside faces sit 15 mm out themselves.
const coverT = mm(COVERING_THICKNESS); // 15
const rearX = add(face(wallOf(parent, "wall-extension-rear"), "east"), coverT); // 12190, flush finished
const rearIn = sub(rearX, partyT); // 11840 inside
const parentRightY = face(wallOf(parent, "wall-extension-right"), "south"); // 4925 bare
const rightY = sub(parentRightY, coverT); // 4910, the parent's finished face: the rooms' south limit
const northStartY = sub(mm(0), coverT); // -15, the house end wall's finished face
const boundaryY = plotBoundaryY(rearX, gardenOuterX); // 169, the plot boundary at the rear face
const taperY = sub(boundaryY, coverT); // 154, the new north wall's outside face
// The new north wall's inner face: its outside line shifted partyT along perpLeft (south).
// face() throws on diagonal walls, so derive the inner line from the wall's own run.
const northRun = Math.hypot(rearX - coreW, taperY - northStartY);
const perpX = (-(taperY - northStartY) * partyT) / northRun; // -18.7
const perpY = ((rearX - coreW) * partyT) / northRun; // 349.5
const northSlope = (taperY - northStartY) / (rearX - coreW);
const innerYAt = (x: number) => northStartY + perpY + (x - coreW - perpX) * northSlope;
// Floor, so the rooms' north edge stays in the clear, never inside the wall body. The house
// end wall's inner face (450) bounds the rooms only at x = coreW, not along the taper.
const roomNorthWest = mm(Math.floor(innerYAt(coreW))); // 335
const roomNorthEast = mm(Math.floor(innerYAt(rearIn))); // 485

// The dining room's clear height: the flat roof's top 100 mm below the first-floor sill, less
// the 400 mm insulated warm roof (user, 18 Dec 2026). 3100 mm of clear height, still taller
// than the house's 2900. The underside is the wall top; the floor slab keeps its own 150.
const roofTop = mm(3500);
const roofT = mm(400);
const floorT = mm(150);
const groundWallH = sub(roofTop, roofT); // 3100

// The new walls read as the garden boundary's dry stone (owner, 27 Dec 2026), not the parent
// extension's green paint. That is the presentation-only `material` enum (elm-88), the same one
// the dry stone boundary wall carries — not a coloured covering, so it adds no thickness and the
// flush faces below hold. Material renders on diagonal walls as it does on the diagonal garden
// boundary, so the tapered north wall takes it too. No green covering (user, 18 Dec 2026).
const northOpts = {
  thickness: partyT,
  material: "stone" as const,
  // Body SOUTH of the start→end line: "left" is +t along perpLeft, which for an east-running
  // wall is +y. "right" would stand the wall 350 mm proud of the end wall, outside the plot.
  justification: "left" as const,
};
const rearOpts = {
  thickness: partyT,
  material: "stone" as const,
  justification: "left" as const, // body west, inside the block; outside face east at rearX
};

const northBasement = wall("wall-dining-north-basement", pt(coreW, northStartY), pt(rearX, taperY), {
  ...northOpts,
  height: m(2.4),
});
const northGround = wall("wall-dining-north-ground", pt(coreW, northStartY), pt(rearX, taperY), {
  ...northOpts,
  height: groundWallH,
});
// The rear wall runs to the parent's bare right-wall line so the corner behind the parent's
// covering is filled and the rear elevation reads continuous.
const rearBasement = wall("wall-dining-rear-basement", pt(rearX, taperY), pt(rearX, parentRightY), {
  ...rearOpts,
  height: m(2.4),
});
const rearGround = wall("wall-dining-rear-ground", pt(rearX, taperY), pt(rearX, parentRightY), {
  ...rearOpts,
  height: groundWallH,
});

/** The block's footprint, north edge along the plot boundary's taper, 15 mm out for flush faces. */
const blockOutline = [pt(coreW, northStartY), pt(rearX, taperY), pt(rearX, parentRightY), pt(coreW, parentRightY)];
/** The rooms' clear outline, inside the new walls and against the neighbours' finished faces. */
const roomOutline = [pt(coreW, roomNorthWest), pt(rearIn, roomNorthEast), pt(rearIn, rightY), pt(coreW, rightY)];

// How far the boundary walls' starts move along their own line: the gate moves with its wall,
// so its offset comes back by this much in the same revision. They stay on the plot line itself.
const boundaryStart = pt(rearX, boundaryY);
const boundaryShift = mm(Math.round(Math.hypot(rearX - coreW, boundaryY))); // 3170

// The garden glazing (user): mostly the room's width, ~800 mm of return wall each side. The
// picture window's four columns stand in for its panes; the basement patio set is sliding DOORS
// (owner, 23 Dec 2026, elm-86): four real leaves, each a 450 mm solid panel with a bar each way
// above it — four panes of 215 × 725 (owner, 26 Dec 2026), like the reference photograph's divided
// leaves. The sliding flag keeps the plan free of the swing arc sliding leaves do not have.
// PVC, not wood (owner, 26 Dec 2026): white framing in the viewer, like the photograph's.
// The framework is 50 mm, not the default 100 (owner, 26 Dec 2026): slimmer side stiles, head
// rail to match, so the leaves read as glass with thin edges.
const slider = doorComponent("door-type-patio-slider", "Sliding patio doors", {
  material: "pvc",
  frame: { width: mm(60) },
  glazing: {
    columns: [1, 1, 1, 1],
    rows: [1, 1],
    rowColumns: [
      [1, 1],
      [1, 1],
    ],
    barWidth: mm(40),
    solidHeight: mm(450),
    railWidth: mm(50),
  },
});
// The picture window (owner, 22 Dec 2026): sill raised to 700 with the head kept at 2900 under
// the insulated roof, so 2200 of glass, and a horizontal bar below a leaded top section. The
// owner asked for 300 mm squares (elm-85): rows [1400, 300, 300] share 2200 − 2×60 − 2×40 =
// 2000 of pane, so the top section is 300 + 40 + 300 = 640 deep and the first bar's top edge
// sits 640 below the glass head; rowColumns gives each top row eight columns of exactly
// (2680 − 7×40) / 8 = 300, so 16 panes of 300 × 300 over four 640 × 1400 plate panes.
const frameW = mm(60);
const barW = mm(40);
const glazeH = mm(2200);
const smallPane = mm(300);
const paneSpace = sub(sub(glazeH, add(frameW, frameW)), add(barW, barW)); // 2000
const leaded = Array.from({ length: 8 }, () => 1);
const picture = windowComponent("window-type-dining-picture", "Dining room glazing", {
  frame: { width: frameW },
  glazing: {
    columns: [1, 1, 1, 1],
    rows: [sub(paneSpace, add(smallPane, smallPane)), smallPane, smallPane],
    barWidth: barW,
    rowColumns: [[1, 1, 1, 1], leaded, leaded],
  },
});
const glazeW = mm(2800);
const glazeCentre = divRound(add(roomNorthEast, rightY), 2); // centre of the clear span, y 485-4910

// The dining flat roof's one plane, before the lantern cuts its lightwell: outline
// [(9025,-15),(12190,154),(12190,4925),(9025,4925)], underside 3100, 400 thick, top 3500.
const diningRoofPlane = roofPlane("roof-dining-plane", blockOutline, {
  eaves: { start: pt(coreW, parentRightY), end: pt(rearX, parentRightY) },
  eavesHeight: groundWallH,
  pitch: deg(0),
  thickness: roofT,
});

// The roof lantern (elm-84): part of THIS revision (owner, 26 Dec 2026), not a nested one.
// 1.5 m front-to-back and as wide as the dining window, centred directly above it (owner,
// 22 Dec 2026), with REAL GLASS (owner, 19 Dec 2026): each slope is a roof window filling it
// save a 50 mm border, so the panes carry the pipeline's semi-transparent glazing style.
// A true lightwell: the flat roof is cut open over the lantern's whole footprint — its one
// plane becomes four pitch-0 planes around a 1.5 × 2.8 m hole. No kerb (owner, 19 Dec 2026):
// the slopes rise straight from the flat roof's top (ridge +3773), so every lantern part is a
// roof part and draws exactly when the flat roof does, in every view.
const host = diningRoofPlane;
const [nw, ne, se] = host.outline;
const midX = divRound(add(nw!.x, ne!.x), 2); // 10608
const centreY = glazeCentre; // the window's own centre: the lantern sits directly above it
const halfDepth = mm(750); // 1.5 m front-to-back (owner)
const halfLength = divRound(glazeW, 2); // 1400: half the window's 2800 width
const x0 = sub(midX, halfDepth); // 9858
const x1 = add(midX, halfDepth); // 11358
const y0 = sub(centreY, halfLength); // 1298
const y1 = add(centreY, halfLength); // 4098
// The roof's north edge tapers: the ring planes' north corners sit on it rounded to whole mm.
const taperAt = (x: number) => mm(Math.round(nw!.y + ((x - nw!.x) * (ne!.y - nw!.y)) / (ne!.x - nw!.x)));
const flat = (id: string, outline: ReturnType<typeof pt>[]) =>
  roofPlane(id, outline, {
    eaves: host.eaves,
    eavesHeight: host.eavesHeight,
    pitch: host.pitch,
    thickness: host.thickness,
  });
const roofWest = flat("roof-dining-plane-west", [nw!, pt(x0, taperAt(x0)), pt(x0, se!.y), pt(nw!.x, se!.y)]);
const roofEast = flat("roof-dining-plane-east", [pt(x1, taperAt(x1)), ne!, se!, pt(x1, se!.y)]);
const roofNorth = flat("roof-dining-plane-north", [pt(x0, taperAt(x0)), pt(x1, taperAt(x1)), pt(x1, y0), pt(x0, y0)]);
const roofSouth = flat("roof-dining-plane-south", [pt(x0, y1), pt(x1, y1), pt(x1, se!.y), pt(x0, se!.y)]);
// Two 60 mm planes rise ~20° — the neighbour's 364/1000 slope over the 750 half-depth —
// straight from the flat roof's top, meeting at a ridge along the long axis (+3773).
const rise = mm(273); // ridge at 3773
const lanternPitch = pitchFrom(rise, halfDepth);
const lanternWest = roofPlane("roof-lantern-west", [pt(x0, y0), pt(midX, y0), pt(midX, y1), pt(x0, y1)], {
  eaves: { start: pt(x0, y1), end: pt(x0, y0) },
  eavesHeight: roofTop,
  pitch: lanternPitch,
  thickness: mm(60),
});
const lanternEast = roofPlane("roof-lantern-east", [pt(midX, y0), pt(x1, y0), pt(x1, y1), pt(midX, y1)], {
  eaves: { start: pt(x1, y0), end: pt(x1, y1) },
  eavesHeight: roofTop,
  pitch: lanternPitch,
  thickness: mm(60),
});
// One roof window per slope, filling it save a 50 mm border; four panes with bars up the slope.
const lantern = windowComponent("window-type-lantern", "Lantern light", {
  frame: { width: mm(60) },
  glazing: { columns: [1, 1, 1, 1], rows: [1], barWidth: mm(40) },
});
const border = mm(50);
const lanternGlazeW = sub(add(halfLength, halfLength), add(border, border)); // 2700: 2800 − 2×50
const lanternGlazeH = mm(690); // the slope is hypot(750,273) ≈ 798; 50 + 690 leaves 58 at the ridge

const ops = [
  addComponents({ doors: [slider], windows: [picture] }),
  // The basement floor grows under the new block, its north edge following the taper.
  update("slab-basement", (s: Slab) => ({
    ...s,
    // Reach both new bare outer faces: step out 15 at the end-wall junction, follow the taper
    // north, stand at rearX east down to the parent's line, then keep the parent's own corners.
    outline: [
      s.outline[0]!,
      s.outline[1]!,
      pt(coreW, northStartY),
      pt(rearX, taperY),
      pt(rearX, parentRightY),
      s.outline[3]!,
      s.outline[4]!,
      s.outline[5]!,
    ],
  })),
  // The patio keeps only what is east of the new rear wall: the strip with the garden steps.
  update("slab-basement-patio", (s: Slab) => ({
    ...s,
    outline: [boundaryStart, s.outline[1]!, s.outline[2]!, pt(rearX, s.outline[3]!.y)],
  })),
  // The boundary's west segments become the new north wall, full height; the east stays.
  replace({ ...wallOf(parent, "wall-patio-retaining-end"), start: boundaryStart }),
  replace({ ...wallOf(parent, "wall-garden-boundary"), start: boundaryStart }),
  update("gate-garden", (o: Door) => ({
    ...o,
    offsetAlongWall: sub(o.offsetAlongWall, boundaryShift),
  })),
  update("downpipe-rear", (d: Downpipe) => ({ ...d, bottom: roofTop })),
  addTo("storey-basement", {
    walls: [northBasement, rearBasement],
    rooms: [{ id: "room-patio-room", name: "Patio Room", outline: roomOutline }],
    // Sliding patio set (owner, elm-86): doors with a 450 mm bottom panel, no swing arc.
    openings: [
      {
        ...door("door-patio-room-garden", rearBasement, centredOn(rearBasement, glazeCentre, glazeW), slider, {
          width: glazeW,
          height: mm(2100),
        }),
        sliding: true,
      },
    ],
  }),
  addTo("storey-ground", {
    walls: [northGround, rearGround],
    slabs: [slab("slab-ground-dining", blockOutline, { thickness: floorT, name: "Dining floor" })],
    // The flat roof is a roof, not a slab: the viewer draws a storey's roofs only once the Roof
    // notch or a storey above is shown, so looking at the ground floor alone sees into the room.
    // Underside at the wall tops (3100), 400 thick insulated warm roof, top at 3500 — 100 below
    // the first-floor sill.
    roofs: [roof("roof-dining", [diningRoofPlane], { name: "Dining flat roof" })],
    // The main roof's rear downpipe used to drop to the basement through what is now the dining
    // room (user, 18 Dec 2026): it stops at the flat roof and discharges onto it. The flat roof
    // falls to its own gutter on the rear edge: centred 30 out, so its 100-wide channel's inner
    // lip stands 20 mm UNDER the roof edge (x 12190) and catches the water leaving it.
    gutters: [
      gutter("gutter-dining-rear", pt(add(rearX, mm(30)), mm(200)), pt(add(rearX, mm(30)), rightY), {
        startBase: sub(roofTop, mm(55)),
        endBase: sub(roofTop, mm(55)),
        width: mm(100),
        depth: mm(55),
        thickness: mm(3),
        name: "Dining roof gutter",
      }),
    ],
    // No downpipe on the rear face (user, 18 Dec 2026): the corner pipe was removed. The
    // gutter still catches the flat roof's water; its outlet is a later decision.
    rooms: [{ id: "room-dining", name: "Dining Room", outline: roomOutline }],
    openings: [
      window("window-dining-garden", rearGround, centredOn(rearGround, glazeCentre, glazeW), picture, {
        width: glazeW,
        // Sill 700 (owner, 22 Dec 2026), head kept at 2900 — a 200 mm ring beam below the 3100
        // underside of the 400 mm insulated roof — so 2200 of glass with a 400 mm top pane.
        height: glazeH,
        sillHeight: mm(700),
      }),
      // The dining room's door from the bedroom, beside the kept bedroom window.
      door(
        "door-bedroom-dining",
        wallOf(parent, "wall-rear"),
        centredOn(wallOf(parent, "wall-rear"), mm(1500), mm(768)),
        internalDoor,
        { width: mm(768), height: mm(2100) },
        { opensInto: "east", hingeAt: "south" },
      ),
    ],
  }),
];

const lanternOps = [
  addComponents({ windows: [lantern] }),
  // Cut the lightwell: the flat roof's one plane becomes four around the lantern footprint.
  update("roof-dining", (r: Roof) => ({ ...r, planes: [roofWest, roofEast, roofNorth, roofSouth] })),
  addTo("storey-ground", {
    // Every lantern part is a storey-ground roof part, so the viewer draws the whole
    // lantern exactly when it draws the flat roof: at the Roof notch or with a storey above.
    roofs: [roof("roof-lantern", [lanternWest, lanternEast], { name: "Roof lantern" })],
    openings: [
      roofWindow("roof-window-lantern-west", lanternWest, { alongEaves: border, upSlope: border }, lantern, {
        width: lanternGlazeW,
        height: lanternGlazeH,
      }),
      roofWindow("roof-window-lantern-east", lanternEast, { alongEaves: border, upSlope: border }, lantern, {
        width: lanternGlazeW,
        height: lanternGlazeH,
      }),
    ],
  }),
];

/**
 * The dining revision as elm-83 left it, before the lantern step: the lantern test's
 * "nothing else moved" pins compare against this, not against the stairwell extension.
 */
export const beforeLantern = revise(parent, ops);

export default revise(parent, [...ops, ...lanternOps]);
