/**
 * The dining roof's lantern (elm-84): 1.5 m front-to-back and as wide as the dining room
 * window (2.8 m), aligned directly above it (owner, 22 Dec 2026), with REAL GLASS (owner,
 * 19 Dec 2026): each slope is a roof window filling it
 * save a 50 mm border, so the panes carry the pipeline's semi-transparent glazing style
 * instead of reading as the solid shape the context model's flat-toned rendering shows.
 * The remaining plane borders read as rafter edges and, at the top, a ridge beam.
 *
 * A true lightwell (owner, 19 Dec 2026: "we should be able to see through the roof lantern
 * into the room below"): the flat roof is cut open over the lantern's whole footprint — its
 * one plane becomes four pitch-0 planes around a 1.5 × 2.8 m hole. No pipeline change: a ring
 * of planes expresses the opening the schema's single-ring polygons cannot.
 *
 * No kerb (owner, 19 Dec 2026, after seeing the ground-only view): the neighbour's 300 mm
 * kerb ring was a ground-storey slab, and slabs draw with their storey while roofs draw at
 * the Roof notch or with a storey above — so the ring floated over the open room whenever
 * the ground storey showed alone. The slopes now rise straight from the flat roof's top
 * (ridge +3773); every part of the lantern is a roof part, so the whole lantern draws
 * exactly when the flat roof does, in every view.
 *
 * Everything existing is read from the parent (dining-extension) via lookups.
 */
import parent from "../../index.js";
import {
  add,
  addComponents,
  addTo,
  divRound,
  mm,
  pitchFrom,
  pt,
  revise,
  roof,
  roofPlane,
  roofWindow,
  storeyOf,
  sub,
  update,
  wallOf,
  windowComponent,
  windowOf,
  type Roof,
} from "../../../../../../../../src/backend/model/index.js";

// The host flat roof, read off its own plane: outline [(9025,-15),(12190,154),(12190,4925),
// (9025,4925)], top = eavesHeight + thickness = 3500.
const host = storeyOf(parent, "storey-ground").roofs!.find((r) => r.id === "roof-dining")!.planes[0]!;
const roofTop = add(host.eavesHeight, host.thickness); // 3500
const [nw, ne, se] = host.outline;
// midX between the roof's west and east edges. The length and the centre come from the dining
// window below (owner, 22 Dec 2026): the lantern is exactly as wide and sits directly above it
// in the garden elevation, so the lightwell pours onto the window's own bay.
const midX = divRound(add(nw!.x, ne!.x), 2); // 10608
const gardenWin = windowOf(parent, "window-dining-garden");
const gardenWall = wallOf(parent, gardenWin.wallId);
// The rear wall runs +y, so plan y = start.y + offset; the window's centre is half its width on.
const centreY = add(gardenWall.start.y, add(gardenWin.offsetAlongWall, divRound(gardenWin.width, 2))); // 2698
const halfDepth = mm(750); // 1.5 m front-to-back (owner)
const halfLength = divRound(gardenWin.width, 2); // 1400: half the window's 2800 width
const x0 = sub(midX, halfDepth); // 9858
const x1 = add(midX, halfDepth); // 11358
const y0 = sub(centreY, halfLength); // 1298
const y1 = add(centreY, halfLength); // 4098

// The lightwell: the flat roof opens over the lantern's whole footprint, so the glass looks
// straight down into the dining room. The roof's north edge tapers, so the ring planes'
// north corners sit on it rounded to whole mm (a kink of at most 0.5 mm, invisible at any
// scale). The flat roof keeps its top, thickness and pitch; only its plane count changes,
// from one solid plane to four around the hole. Same eaves line: at pitch 0 every line is level.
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
// straight from the flat roof's top, meeting at a ridge along the long axis (+3773). Their
// eaves sit on the hole's edge, so the slopes seat on the roof itself with no kerb between.
const rise = mm(273); // ridge at 3773
const pitch = pitchFrom(rise, halfDepth);
const west = roofPlane("roof-lantern-west", [pt(x0, y0), pt(midX, y0), pt(midX, y1), pt(x0, y1)], {
  eaves: { start: pt(x0, y1), end: pt(x0, y0) },
  eavesHeight: roofTop,
  pitch,
  thickness: mm(60),
});
const east = roofPlane("roof-lantern-east", [pt(midX, y0), pt(x1, y0), pt(x1, y1), pt(midX, y1)], {
  eaves: { start: pt(x1, y0), end: pt(x1, y1) },
  eavesHeight: roofTop,
  pitch,
  thickness: mm(60),
});

// Real glass (owner): one roof window per slope, filling it save a 50 mm border — the panes
// carry the glazing style (semi-transparent) in the IFC and the viewer, the frame and bars
// frame white. Four panes per slope with bars running up it, the dining glazing's column pattern.
const lantern = windowComponent("window-type-lantern", "Lantern light", {
  frame: { width: mm(60) },
  glazing: { columns: [1, 1, 1, 1], rows: [1], barWidth: mm(40) },
});
const border = mm(50);
const glazeW = sub(add(halfLength, halfLength), add(border, border)); // 2700: 2800 − 2×50
const glazeH = mm(690); // the slope is hypot(750,273) ≈ 798; 50 + 690 leaves 58 at the ridge

export default revise(parent, [
  addComponents({ windows: [lantern] }),
  // Cut the lightwell: the flat roof's one plane becomes four around the lantern footprint.
  update("roof-dining", (r: Roof) => ({ ...r, planes: [roofWest, roofEast, roofNorth, roofSouth] })),
  addTo("storey-ground", {
    // Every lantern part is a storey-ground roof part, so the viewer draws the whole
    // lantern exactly when it draws the flat roof: at the Roof notch or with a storey above.
    roofs: [roof("roof-lantern", [west, east], { name: "Roof lantern" })],
    openings: [
      roofWindow("roof-window-lantern-west", west, { alongEaves: border, upSlope: border }, lantern, {
        width: glazeW,
        height: glazeH,
      }),
      roofWindow("roof-window-lantern-east", east, { alongEaves: border, upSlope: border }, lantern, {
        width: glazeW,
        height: glazeH,
      }),
    ],
  }),
]);
