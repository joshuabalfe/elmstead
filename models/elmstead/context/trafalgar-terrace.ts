/**
 * The Trafalgar Road terrace's builder: Trafalgar Road runs along Elmstead's end wall, at right angles to Picton Road, and this terrace stands on its far side.
 * It is not a model; `trafalgarRun` builds one run of it as a model of its own, grey context that Elmstead refers to (see ./trafalgar-road, ./trafalgar-road-west and
 * ./trafalgar-road-east). A very basic representation: plain two-storey terrace houses with no doors, windows or other detail (owner), under a gabled roof whose ridge
 * runs along the road, with an 800 mm pavement along its front and a flat-roofed extension at the rear of most houses (owner), of varying kinds.
 *
 * The owner gives one measurement: 7.5 m from Elmstead's end wall to the terrace's front wall. Everything else is a guess, to replace as it is known: the block is 8 m
 * deep (as the Culver Park houses are), with the same walls, eaves and pitch (see ./back-street.ts), and its houses are 5 m wide. The street continues beyond what is rendered
 * here (owner), so the terrace runs on a further `runOn` (20 m, a guess) past each end of the middle run, in a model of its own at each end that Elmstead fades out (one
 * reference's fade is one line, so one model cannot fade at both ends). Its houses are alike and show nothing but a dividing wall between neighbours, up to the roof's gable (owner), and an end wall at each end of the terrace (owner), so nobody can see in
 * like a tunnel; the front and rear walls and the roof run on across them. The end walls are at the far ends of the faded runs, so they have faded out by there.
 *
 * It follows the taper of the garden (owner): level with Elmstead's end wall its front wall's outer face stands at plan y = −`roadWidth`, the block extending on to
 * −`roadWidth` − `depth`, and past the end wall's far corner both walls move in with the garden's boundary, which the street behind's plots carry on, so the block stays
 * the same depth.
 *
 * Their origin is Elmstead's, so Elmstead places each at (0, 0).
 */
import {
  defineBuilding,
  deg,
  mm,
  pt,
  roof,
  roofPlane,
  slab,
  wall,
  type BuildingModel,
  type Roof,
  type Slab,
  type Wall,
} from "../../../src/backend/model/index.js";
import { gardenOuterX, gardenTaper } from "../garden.js";
import { coreW, streetFloor } from "../shared.js";
import { box, eavesHeight, gableWall, pitch, roofT, wallT } from "./back-street.js";

/** From Elmstead's end wall to the terrace's front wall (owner). */
export const roadWidth = 7500;
/** The pavement along the front of the terrace: 800 mm wide (owner). */
export const pavementWidth = 800;
/** GUESS: a house's width along the road, so the extensions are this wide at most. Houses are counted from Elmstead's end wall's far corner (where the taper starts), so none straddles it. */
export const houseWidth = 5000;
/** GUESS: the extensions' depth, behind the rear wall. */
export const extDepth = 3000;
/** GUESS: the gap between one house's roof and walls and the next's, over the party wall: a thin dark line (the Culver Park and Picton Road houses have the same). */
export const seam = 10;
/** How deep each house's garden is, behind its rear wall (owner). */
export const gardenDepth = 20000;
/** GUESS: the fences between the gardens: thin walls 1.8 m high, as Elmstead's own garden fence is (the model has no fence type). */
export const gardenFenceHeight = 1800;
const gardenFenceT = 50;
/** The walls across the foot of the gardens (owner): 2.2 m high, as Culver Park (Opposite)'s garden walls are. */
export const gardenWallHeight = 2200;
/** GUESS: the block's depth, front wall to rear wall, as the Culver Park houses'. */
export const depth = 8000;
/** GUESS: how far the terrace runs on past each end of the middle run, since the street continues (owner), and so how far it fades over. */
export const runOn = 20000;

const frontY = -roadWidth;
const rearY = frontY - depth;

// The garden's end-side boundary runs straight along Elmstead's end wall, then tapers (see ../garden.ts) and the street behind's plots carry the same
// taper on. The terrace follows it (owner): its front and rear walls stand level with Elmstead's end wall as far as the end wall's far corner, then
// both move in with the boundary, so the block is the same depth all the way along. A run that crosses that corner is two blocks that meet at it.
export const bendX = Number(coreW);
const slope = Number(gardenTaper) / (Number(gardenOuterX) - bendX);
/** How far the boundary has moved in from Elmstead's end wall's line at plan x. */
const shift = (x: number) => Math.max(0, x - bendX) * slope;
/** The plan x of the house boundary `n` houses on from the corner where the taper starts. */
export const houseX = (n: number) => bendX + n * houseWidth;

/** The middle run: solid from 3 houses (owner) before Elmstead's front line to 3 past the street behind's front line, at house boundaries. */
export const middle = { from: houseX(-5), to: houseX(12) };
/** The runs either side of it, each `runOn` long, fading out away from the middle run. */
export const west = { from: middle.from - runOn, to: middle.from };
export const east = { from: middle.to, to: middle.to + runOn };

/**
 * The extensions (owner): each house has a flat-roofed one at its rear, of a few kinds that vary along the terrace so it does not read as a pattern. The owner's three
 * (full width and two storeys, full width and one storey, three quarters of the width and two storeys) are the most common; GUESS: a half-width two-storey one, a
 * three-quarter-width single-storey one and none at all vary them. The choice for each house is fixed (a hash of its place along the terrace, never the same kind
 * as the house before), so the terrace is the same every time it is built, whichever run a house is in. GUESS: a narrower one stands against its east party wall; a single
 * storey is 2.6 m to its eaves (as Culver Park's); they are all 3 m deep. They follow the rear wall's taper, which carries on behind them.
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
/** A fixed hash of house n's place, counted from the end wall's far corner. */
const pick = (n: number) => ((Math.imul(n + 1000, 2654435761) >>> 0) >>> 8) % extensionKinds.length;
export interface Extension {
  /** The house it is at the rear of, counted from the end wall's far corner (house n stands between boundary n and n + 1). */
  house: number;
  /** Its place in ids: its house counted from the terrace's west end. */
  id: number;
  xa: number;
  xb: number;
  height: number;
  kind: string;
}
const firstHouse = Math.round((west.from - bendX) / houseWidth);
const lastHouse = Math.round((east.to - bendX) / houseWidth);
/** Every house's extension along the whole terrace, in all three runs. */
export const extensions: Extension[] = [];
let before = "";
for (let n = firstHouse; n < lastHouse; n++) {
  let idx = pick(n);
  // Never the same kind as the house before (some kinds are listed twice, to be commoner).
  while (extensionKinds[idx]!.name === before) idx = (idx + 1) % extensionKinds.length;
  const kind = extensionKinds[idx]!;
  before = kind.name;
  if (kind.width === 0) continue;
  const xb = houseX(n + 1);
  extensions.push({ house: n, id: n - firstHouse, xa: xb - kind.width, xb, height: kind.height, kind: kind.name });
}

const p = (x: number, y: number) => pt(mm(Math.round(x)), mm(Math.round(y)));
const plane = (eaves: Parameters<typeof roofPlane>[2]["eaves"], outline: ReturnType<typeof p>[], id: string) =>
  roofPlane(id, outline, { eaves, eavesHeight: mm(eavesHeight), pitch: deg(pitch), thickness: mm(roofT) });

/** A gabled roof over the block between plan x `a` and `b`, its ridge along the road, midway between its front and rear walls. */
function blockRoof(id: string, a: number, b: number): Roof {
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

/** One run of the terrace, between two house boundaries (plan x `from` and `to`), as a model of its own. */
export function trafalgarRun(run: { from: number; to: number }, slug: string, name: string): BuildingModel {
  const { from, to } = run;
  // The blocks: the run in one, or in two where it crosses the corner at which the taper starts.
  const spans = from < bendX && bendX < to ? [[from, bendX] as const, [bendX, to] as const] : [[from, to] as const];
  // Each block cut at the house boundaries in it.
  const houseSpans = spans.flatMap(([a, b]) => {
    const cuts = [a];
    for (let n = Math.floor((a - bendX) / houseWidth) + 1; houseX(n) < b; n++) if (houseX(n) > a) cuts.push(houseX(n));
    cuts.push(b);
    return cuts.slice(1).map((x, i) => [cuts[i]!, x] as const);
  });
  // The front and rear walls of each house, a thin gap between neighbours' (`seam`, over the party wall) so the houses are marked off on the facade by a line.
  // The ends of the terrace have none. The block's end walls are left out: the dividing walls below stand on the house boundaries, and at the terrace's two ends.
  const walls: Wall[] = houseSpans.flatMap(([a, b], i) => {
    const w = box(
      `wall-${slug}-${i}`,
      a === west.from ? a : a + seam / 2,
      b === east.to ? b : b - seam / 2,
      (x) => rearY + shift(x),
      (x) => frontY + shift(x),
      "y",
    );
    return [w.south, w.north];
  });
  // A wall across the block on each house boundary: a party wall between neighbours, and an end wall at each end of the terrace, so nobody can see in. The run
  // that starts at a boundary has it; the east run has the terrace's east end too.
  const frontAt = (x: number) => frontY + shift(x);
  const rearAt = (x: number) => rearY + shift(x);
  const dividers: Wall[] = [];
  const firstN = Math.ceil((from - bendX) / houseWidth);
  for (let n = firstN; houseX(n) < to || (houseX(n) === to && to === east.to); n++) {
    const x = houseX(n);
    const isWest = x === west.from;
    const eastEnd = x === east.to;
    const id = `wall-${slug}-${isWest ? "end-west" : eastEnd ? "end-east" : `party-${n - firstHouse}`}`;
    // An end wall stands inside the block, its outer face on the end line, as `box`'s do; a party wall on the boundary.
    dividers.push(
      gableWall(
        id,
        x,
        eastEnd ? rearAt(x) + wallT : frontAt(x) - wallT,
        eastEnd ? frontAt(x) - wallT : rearAt(x) + wallT,
        depth,
        isWest || eastEnd ? "left" : "centre",
      ),
    );
  }
  const mine = extensions.filter((e) => e.xa >= from && e.xb <= to);
  const extWalls = mine.flatMap((e, i) => {
    // Its north wall would stand against the rear wall of the block, which is left whole.
    const w = box(
      `wall-${slug}-ext-${e.id}`,
      e.xa,
      e.xb,
      (x) => rearY + shift(x) - extDepth,
      (x) => rearY + shift(x),
      "none",
      e.height,
    );
    // A neighbour whose east wall stands on this one's west line shares it, if that wall is as tall as this extension: a taller one needs a west wall of its own above the
    // shorter neighbour's, or its side is open.
    const before = mine[i - 1];
    return before && before.xb === e.xa && before.height >= e.height ? [w.south, w.east] : [w.south, w.east, w.west];
  });
  const extRoofs: Slab[] = mine.map((e) =>
    slab(
      `slab-${slug}-ext-roof-${e.id}`,
      [
        p(e.xa, rearY + shift(e.xa) - extDepth),
        p(e.xb, rearY + shift(e.xb) - extDepth),
        p(e.xb, rearY + shift(e.xb)),
        p(e.xa, rearY + shift(e.xa)),
      ],
      { thickness: mm(150), elevationOffset: mm(e.height + 150), name: "Extension flat roof" },
    ),
  );
  // Each house's garden (owner): a lawn the house's width and `gardenDepth` deep behind its rear wall, following the taper as the rear wall does, with a thin fence
  // along each party line between neighbours' gardens. The ends of the terrace have none. A lawn is a thin grass slab at the street's level, as the pavement is paving.
  const lawns: Slab[] = houseSpans.map(([a, b], i) =>
    slab(
      `slab-${slug}-garden-${i}`,
      [p(a, rearAt(a) - gardenDepth), p(b, rearAt(b) - gardenDepth), p(b, rearAt(b)), p(a, rearAt(a))],
      { thickness: mm(100), material: "grass", name: "Garden" },
    ),
  );
  const fences: Wall[] = [];
  for (let n = firstN; houseX(n) < to; n++) {
    const x = houseX(n);
    if (x === west.from) continue;
    // From the rear wall's line back to the end of the gardens, centred on the party line.
    fences.push(
      wall(`wall-${slug}-garden-fence-${n - firstHouse}`, p(x, rearAt(x)), p(x, rearAt(x) - gardenDepth), {
        thickness: mm(gardenFenceT),
        justification: "centre",
        height: mm(gardenFenceHeight),
        name: "Garden fence",
      }),
    );
  }

  // The rear wall across the foot of the gardens (owner): one for each house, along its lawn's far edge, its body inside the garden.
  const rearWalls: Wall[] = houseSpans.map(([a, b], i) =>
    wall(`wall-${slug}-garden-rear-${i}`, p(a, rearAt(a) - gardenDepth), p(b, rearAt(b) - gardenDepth), {
      thickness: mm(wallT),
      justification: "left",
      height: mm(gardenWallHeight),
      name: "Garden wall",
    }),
  );

  // The pavement along the front, on the road side of the front wall, bending with it where the taper starts. A plain paved slab 100 mm thick with its top at the
  // street's level, as ./pavement's.
  const kerb = spans.flatMap(([a, b], i) => (i === 0 ? [a, b] : [b]));
  const pavement = slab(
    `slab-${slug}-pavement`,
    [
      ...kerb.map((x) => p(x, frontY + shift(x))),
      ...[...kerb].reverse().map((x) => p(x, frontY + shift(x) + pavementWidth)),
    ],
    { thickness: mm(100), material: "paving", name: "Pavement" },
  );
  return defineBuilding({
    project: { id: `project-${slug}`, name },
    site: { id: `site-${slug}`, name: `${name} site` },
    building: { id: `building-${slug}`, name, groundLevel: streetFloor.elevation },
    components: { doors: [], windows: [] },
    storeys: [
      {
        id: `storey-${slug}`,
        name,
        elevation: streetFloor.elevation,
        walls: [...walls, ...dividers, ...extWalls, ...fences, ...rearWalls],
        openings: [],
        rooms: [],
        slabs: [...lawns, ...extRoofs, pavement],
        // One roof for each house, a thin gap between neighbours' showing the party wall's top between them: a line over each party wall, no raised ridge.
        roofs: houseSpans.map(([a, b], i) =>
          blockRoof(`roof-${slug}-${i}`, a === west.from ? a : a + seam / 2, b === east.to ? b : b - seam / 2),
        ),
      },
    ],
  });
}
