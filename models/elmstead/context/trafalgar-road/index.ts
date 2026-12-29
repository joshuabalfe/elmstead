/**
 * The Trafalgar Road terrace: grey context, a model of its own that Elmstead refers to. Trafalgar Road runs along Elmstead's end wall, at right
 * angles to Picton Road, and this terrace stands on its far side. A very basic representation: one uniform block of plain two-storey terrace
 * houses with no doors, windows or other detail (owner), under a gabled roof whose ridge runs along the road, with an 800 mm pavement along its front and a flat-roofed extension at the rear of most houses (owner), of varying kinds.
 *
 * The owner gives one measurement: 7.5 m from Elmstead's end wall to the terrace's front wall. Everything else is a guess, to replace as it is known:
 * the block is 8 m deep (as the Culver Park houses are), with the same walls, eaves and pitch (see ../back-street.ts), and runs from Elmstead's front line
 * along the road as far as the street behind's front line (where Culver Park crosses it), then on a further `runOn` (20 m, a guess) past each end, since the street continues beyond what is rendered here. It is not divided into houses: they are alike and show nothing, so the block is one set of walls and one roof.
 *
 * It follows the taper of the garden (owner): level with Elmstead's end wall its front wall's outer face stands at plan y = −`roadWidth`, the block extending on to −`roadWidth` − `depth`,
 * and past the end wall's far corner both walls move in with the garden's boundary, which the street behind's plots carry on, so the block stays the same depth.
 *
 * Its origin is Elmstead's, so Elmstead places it at (0, 0).
 */
import {
  defineBuilding,
  deg,
  mm,
  pt,
  roof,
  roofPlane,
  slab,
  type Storey,
} from "../../../../src/backend/model/index.js";
import { gardenOuterX, gardenTaper } from "../../garden.js";
import { coreW, streetFloor } from "../../shared.js";
import { box, eavesHeight, firstHouseSizes, pitch, roofT } from "../back-street.js";

/** From Elmstead's end wall to the terrace's front wall (owner). */
export const roadWidth = 7500;
/** The pavement along the front of the terrace: 800 mm wide (owner). */
export const pavementWidth = 800;
/** GUESS: a house's width along the road, so the extensions are this wide at most. Houses are counted from Elmstead's end wall's far corner (where the taper starts), so none straddles it. */
export const houseWidth = 5000;
/** GUESS: the extensions' depth, behind the rear wall. */
export const extDepth = 3000;
/** GUESS: the block's depth, front wall to rear wall, as the Culver Park houses'. */
export const depth = 8000;

/** GUESS: how far the terrace runs on past each end of what is rendered here, since the street continues (owner): towards Picton Road and on past the street behind. */
export const runOn = 20000;
export const x0 = -runOn;
export const x1 = Number(gardenOuterX) + firstHouseSizes.plotLength + runOn;
const frontY = -roadWidth;
const rearY = frontY - depth;

// The garden's end-side boundary runs straight along Elmstead's end wall, then tapers (see ../../garden.ts) and the street behind's plots carry the same
// taper on. The terrace follows it (owner): its front and rear walls stand level with Elmstead's end wall as far as the end wall's far corner, then
// both move in with the boundary, so the block is the same depth all the way along. It is two blocks that meet at that corner.
const bendX = Number(coreW);
const slope = Number(gardenTaper) / (Number(gardenOuterX) - bendX);
/** How far the boundary has moved in from Elmstead's end wall's line at plan x. */
const shift = (x: number) => Math.max(0, x - bendX) * slope;

const near = box(
  "wall-trafalgar-near",
  x0,
  bendX,
  () => rearY,
  () => frontY,
  "y",
);
const far = box(
  "wall-trafalgar",
  bendX,
  x1,
  (x) => rearY + shift(x),
  (x) => frontY + shift(x),
  "y",
);

/**
 * The extensions (owner): each house has a flat-roofed one at its rear, of a few kinds that vary along the terrace so it does not read as a pattern. The owner's three
 * (full width and two storeys, full width and one storey, three quarters of the width and two storeys) are the most common; GUESS: a half-width two-storey one, a
 * three-quarter-width single-storey one and none at all vary them. The choice for each house is fixed (a hash of its place along the terrace, never the same kind
 * as the house before), so the model is the same every time it is built. GUESS: a narrower one stands against its east party wall; a single storey is 2.6 m to its
 * eaves (as Culver Park's); they are all 3 m deep. A house at either end of the block that is cut short has none. They follow the rear wall's taper, which carries on behind them.
 */
export const extensionKinds = [
  { name: "full two-storey", width: houseWidth, height: eavesHeight },
  { name: "full single-storey", width: houseWidth, height: 2600 },
  { name: "three-quarter two-storey", width: (houseWidth * 3) / 4, height: eavesHeight },
  { name: "full two-storey", width: houseWidth, height: eavesHeight },
  { name: "full single-storey", width: houseWidth, height: 2600 },
  { name: "three-quarter two-storey", width: (houseWidth * 3) / 4, height: eavesHeight },
  { name: "half two-storey", width: houseWidth / 2, height: eavesHeight },
  { name: "three-quarter single-storey", width: (houseWidth * 3) / 4, height: 2600 },
  { name: "none", width: 0, height: 0 },
];
/** A fixed hash of house k's place, counted from the end wall's far corner. */
const pick = (k: number) => ((Math.imul(k + 1000, 2654435761) >>> 0) >>> 8) % extensionKinds.length;
const firstHouse = Math.ceil((x0 - bendX) / houseWidth);
const lastHouse = Math.floor((x1 - bendX) / houseWidth);
/** Each extension: its west and east ends (plan x) and its eaves height. */
export const extensions: { xa: number; xb: number; height: number; kind: string }[] = [];
let before = "";
for (let k = firstHouse; k < lastHouse; k++) {
  let idx = pick(k);
  // Never the same kind as the house before (some kinds are listed twice, to be commoner).
  while (extensionKinds[idx]!.name === before) idx = (idx + 1) % extensionKinds.length;
  const kind = extensionKinds[idx]!;
  before = kind.name;
  if (kind.width === 0) continue;
  const xb = bendX + (k + 1) * houseWidth;
  extensions.push({ xa: xb - kind.width, xb, height: kind.height, kind: kind.name });
}
const extWalls = extensions.flatMap(({ xa, xb, height }, i) => {
  // Its north wall would stand against the rear wall of the block, which is left whole.
  const e = box(
    `wall-trafalgar-ext-${i}`,
    xa,
    xb,
    (x) => rearY + shift(x) - extDepth,
    (x) => rearY + shift(x),
    "none",
    height,
  );
  // A neighbour whose east wall stands on this one's west line shares it.
  const shared = extensions[i - 1]?.xb === xa;
  return shared ? [e.south, e.east] : [e.south, e.east, e.west];
});
const extRoofs = extensions.map(({ xa, xb, height }, i) =>
  slab(
    `slab-trafalgar-ext-roof-${i}`,
    [
      pt(mm(xa), mm(Math.round(rearY + shift(xa) - extDepth))),
      pt(mm(xb), mm(Math.round(rearY + shift(xb) - extDepth))),
      pt(mm(xb), mm(Math.round(rearY + shift(xb)))),
      pt(mm(xa), mm(Math.round(rearY + shift(xa)))),
    ],
    { thickness: mm(150), elevationOffset: mm(height + 150), name: "Extension flat roof" },
  ),
);

const p = (x: number, y: number) => pt(mm(Math.round(x)), mm(Math.round(y)));
const plane = (eaves: Parameters<typeof roofPlane>[2]["eaves"], outline: ReturnType<typeof p>[], id: string) =>
  roofPlane(id, outline, { eaves, eavesHeight: mm(eavesHeight), pitch: deg(pitch), thickness: mm(roofT) });

/** A gabled roof over the block between plan x `a` and `b`, its ridge along the road, midway between its front and rear walls. */
function blockRoof(id: string, a: number, b: number) {
  const front = (x: number) => frontY + shift(x);
  const rear = (x: number) => rearY + shift(x);
  const mid = (x: number) => (front(x) + rear(x)) / 2;
  return roof(
    id,
    [
      // The front slope's eaves run -x along the front wall with the ridge to their left (-y); the rear slope's run +x with the ridge to their left (+y).
      plane(
        { start: p(b, front(b)), end: p(a, front(a)) },
        [p(b, mid(b)), p(b, front(b)), p(a, front(a)), p(a, mid(a))],
        `${id}-front`,
      ),
      plane(
        { start: p(a, rear(a)), end: p(b, rear(b)) },
        [p(a, mid(a)), p(a, rear(a)), p(b, rear(b)), p(b, mid(b))],
        `${id}-rear`,
      ),
    ],
    { name: "Terrace roof" },
  );
}

const storey: Storey = {
  id: "storey-trafalgar",
  name: "Trafalgar Road terrace",
  elevation: streetFloor.elevation,
  // The near block's east wall would stand against the far block's west wall, which is left whole.
  walls: [near.south, near.north, near.west, ...Object.values(far), ...extWalls],
  openings: [],
  rooms: [],
  // The pavement along the front, on the road side of the front wall, bending with it where the taper starts. A plain paved slab 100 mm thick with its top at the street's level, as ../pavement's.
  slabs: [
    ...extRoofs,
    slab(
      "slab-trafalgar-pavement",
      [
        p(x0, frontY),
        p(bendX, frontY),
        p(x1, frontY + shift(x1)),
        p(x1, frontY + shift(x1) + pavementWidth),
        p(bendX, frontY + pavementWidth),
        p(x0, frontY + pavementWidth),
      ],
      { thickness: mm(100), material: "paving", name: "Pavement" },
    ),
  ],
  roofs: [blockRoof("roof-trafalgar-near", x0, bendX), blockRoof("roof-trafalgar", bendX, x1)],
};

export default defineBuilding({
  project: { id: "project-trafalgar", name: "Trafalgar Road terrace" },
  site: { id: "site-trafalgar", name: "Trafalgar Road terrace site" },
  building: { id: "building-trafalgar", name: "Trafalgar Road terrace", groundLevel: streetFloor.elevation },
  components: { doors: [], windows: [] },
  storeys: [storey],
});
