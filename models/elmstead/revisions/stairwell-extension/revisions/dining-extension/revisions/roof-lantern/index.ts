/**
 * The dining roof's lantern (elm-84): a 1.5 × 3 m lantern centred on the dining extension's
 * flat roof, on the neighbour's construction (kerb + two pitched planes) but with REAL
 * GLASS (owner, 19 Dec 2026): each slope is a roof window filling it save a 50 mm border, so
 * the panes carry the pipeline's semi-transparent glazing style instead of reading as the
 * solid shape the context model's flat-toned rendering shows. The remaining plane borders
 * read as rafter edges and, at the top, a ridge beam.
 *
 * A true lightwell (owner, 19 Dec 2026: "we should be able to see through the roof lantern
 * into the room below"): the kerb is a 100 mm-wide RING, not the neighbour's solid slab lid,
 * and the flat roof under it is cut open — its one plane becomes four pitch-0 planes around
 * a 1.3 × 2.8 m hole at the kerb's inner face. No pipeline change: a ring of planes expresses
 * the opening the schema's single-ring polygons cannot.
 *
 * The kerb ring sits on storey-ground with the lantern roofs. Slabs draw with their storey
 * while roofs draw at the Roof notch or with a storey above, so no storey choice tracks the
 * roofs exactly (review, 19 Dec 2026): on the ground storey the single desync is the
 * neighbour's own quirk — the ring stands over the open room at ground-only view. On the
 * first floor it was worse: an intermediate notch drew the lantern with open sides, and
 * first-only drew the ring alone. Ground storey it is; the quirk is accepted and flagged.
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
  slab,
  storeyOf,
  sub,
  update,
  windowComponent,
  type Roof,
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

// The lightwell: a 100 mm kerb ring around a 1.3 × 2.8 m hole, so the glass looks straight
// down into the dining room. The flat roof's north edge tapers, so the ring planes' north
// corners sit on it rounded to whole mm (a kink of at most 0.25 mm, invisible at any scale).
const kerbW = mm(100);
const hx0 = add(x0, kerbW); // 9958
const hx1 = sub(x1, kerbW); // 11258
const hy0 = add(y0, kerbW); // 1098
const hy1 = sub(y1, kerbW); // 3898
const taperAt = (x: number) => mm(Math.round(nw!.y + ((x - nw!.x) * (ne!.y - nw!.y)) / (ne!.x - nw!.x)));
// The flat roof keeps its top, thickness and pitch; only its plane count changes, from one
// solid plane to four around the hole. Same eaves line: at pitch 0 every line is level.
const flat = (id: string, outline: ReturnType<typeof pt>[]) =>
  roofPlane(id, outline, {
    eaves: host.eaves,
    eavesHeight: host.eavesHeight,
    pitch: host.pitch,
    thickness: host.thickness,
  });
const roofWest = flat("roof-dining-plane-west", [nw!, pt(hx0, taperAt(hx0)), pt(hx0, se!.y), pt(nw!.x, se!.y)]);
const roofEast = flat("roof-dining-plane-east", [pt(hx1, taperAt(hx1)), ne!, se!, pt(hx1, se!.y)]);
const roofNorth = flat("roof-dining-plane-north", [
  pt(hx0, taperAt(hx0)),
  pt(hx1, taperAt(hx1)),
  pt(hx1, hy0),
  pt(hx0, hy0),
]);
const roofSouth = flat("roof-dining-plane-south", [pt(hx0, hy1), pt(hx1, hy1), pt(hx1, se!.y), pt(hx0, se!.y)]);

// The neighbour's proportions scaled to the smaller footprint: a 300 mm kerb seats on the
// roof (the slab's elevationOffset is its top, so it extends down to the roof's top), and
// two 60 mm planes rise ~20° — the neighbour's 364/1000 slope over the 750 half-depth.
// The kerb is a ring of four slabs, open in the middle, on the ground storey with the roofs
// it carries; at ground-only view it stands over the open room (the neighbour's quirk).
const kerbT = mm(300);
const kerbTop = add(roofTop, kerbT); // 3800
const kerbOpts = { thickness: kerbT, elevationOffset: kerbTop, name: "Lantern kerb" };
const kerbWest = slab("slab-lantern-kerb-west", [pt(x0, y0), pt(hx0, y0), pt(hx0, y1), pt(x0, y1)], kerbOpts);
const kerbEast = slab("slab-lantern-kerb-east", [pt(hx1, y0), pt(x1, y0), pt(x1, y1), pt(hx1, y1)], kerbOpts);
const kerbNorth = slab("slab-lantern-kerb-north", [pt(hx0, y0), pt(hx1, y0), pt(hx1, hy0), pt(hx0, hy0)], kerbOpts);
const kerbSouth = slab("slab-lantern-kerb-south", [pt(hx0, hy1), pt(hx1, hy1), pt(hx1, y1), pt(hx0, y1)], kerbOpts);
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
  // Cut the lightwell: the flat roof's one plane becomes four around the kerb's inner face.
  update("roof-dining", (r: Roof) => ({ ...r, planes: [roofWest, roofEast, roofNorth, roofSouth] })),
  addTo("storey-ground", {
    slabs: [kerbWest, kerbEast, kerbNorth, kerbSouth],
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
