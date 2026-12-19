/**
 * The dining roof's lantern (elm-84): a 1.5 × 3 m lantern centred on the dining extension's
 * flat roof, on the neighbour's construction (kerb slab + two pitched planes) but with REAL
 * GLASS (owner, 19 Dec 2026): each slope is a roof window filling it save a 50 mm border, so
 * the panes carry the pipeline's semi-transparent glazing style instead of reading as the
 * solid shape the context model's flat-toned rendering shows. The remaining plane borders
 * read as rafter edges and, at the top, a ridge beam.
 *
 * The flat roof under the lantern is not cut away — the neighbour's accepted simplification:
 * the model shows the lantern, not a true lightwell through the 400 mm insulated roof.
 *
 * Everything is read from the parent (dining-extension) via lookups; the revision only adds.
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
  slab,
  storeyOf,
  sub,
  windowComponent,
} from "../../../../../../../../src/backend/model/index.js";

// The host flat roof, read off its own plane: outline [(9025,-15),(12190,154),(12190,4925),
// (9025,4925)], top = eavesHeight + thickness = 3500.
const host = storeyOf(parent, "storey-ground").roofs!.find((r) => r.id === "roof-dining")!.planes[0]!;
const roofTop = add(host.eavesHeight, host.thickness); // 3500
const [nw, ne, se] = host.outline;
// Centred on the roof: midX between the west and east edges; centreY between the tapered
// north edge's y at midX and the south edge, so the margins match on the taper too.
const midX = divRound(add(nw!.x, ne!.x), 2); // 10608
const northAtMid = mm(Math.round(nw!.y + ((midX - nw!.x) * (ne!.y - nw!.y)) / (ne!.x - nw!.x))); // 70
const centreY = divRound(add(northAtMid, se!.y), 2); // 2498
const halfDepth = mm(750); // 1.5 m front-to-back (owner)
const halfLength = mm(1500); // 3 m along the ridge (owner)
const x0 = sub(midX, halfDepth); // 9858
const x1 = add(midX, halfDepth); // 11358
const y0 = sub(centreY, halfLength); // 998
const y1 = add(centreY, halfLength); // 3998
const rect = [pt(x0, y0), pt(x1, y0), pt(x1, y1), pt(x0, y1)];

// The neighbour's proportions scaled to the smaller footprint: a 300 mm solid kerb seats on
// the roof (the slab's elevationOffset is its top, so it extends down to the roof's top),
// and two 60 mm planes rise ~20° — the neighbour's 364/1000 slope over the 750 half-depth.
const kerbT = mm(300);
const kerbTop = add(roofTop, kerbT); // 3800
const rise = mm(273); // ridge at 4073
const pitch = pitchFrom(rise, halfDepth);
const west = roofPlane("roof-lantern-west", [pt(x0, y0), pt(midX, y0), pt(midX, y1), pt(x0, y1)], {
  eaves: { start: pt(x0, y1), end: pt(x0, y0) },
  eavesHeight: kerbTop,
  pitch,
  thickness: mm(60),
});
const east = roofPlane("roof-lantern-east", [pt(midX, y0), pt(x1, y0), pt(x1, y1), pt(midX, y1)], {
  eaves: { start: pt(x1, y0), end: pt(x1, y1) },
  eavesHeight: kerbTop,
  pitch,
  thickness: mm(60),
});

// Real glass (owner): one roof window per slope, filling it save a 50 mm border — the panes
// carry the glazing style (semi-transparent) in the IFC and the viewer, the frame and bars
// frame white. Four panes per slope with bars running up it, the dining glazing's pattern.
const lantern = windowComponent("window-type-lantern", "Lantern light", {
  frame: { width: mm(60) },
  glazing: { columns: [1, 1, 1, 1], rows: [1], barWidth: mm(40) },
});
const border = mm(50);
const glazeW = mm(2900); // 3000 − 2×50, the full length bar the borders
const glazeH = mm(690); // the slope is hypot(750,273) ≈ 798; 50 + 690 leaves 58 at the ridge

export default revise(parent, [
  addComponents({ windows: [lantern] }),
  addTo("storey-ground", {
    slabs: [slab("slab-lantern-kerb", rect, { thickness: kerbT, elevationOffset: kerbTop, name: "Lantern kerb" })],
    // The lantern's planes are storey-ground roofs, so the viewer draws them exactly when it
    // draws the flat roof: at the Roof notch or with a storey above.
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
