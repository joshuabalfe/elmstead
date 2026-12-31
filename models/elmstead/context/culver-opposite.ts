/**
 * The terrace across Culver Park from its houses, facing them: very simple plain two-storey houses with no doors, windows, bays or other detail (owner), as on Trafalgar Road
 * (./trafalgar-terrace.ts), whose walls, roof and extensions it follows. It is not a model; `culverOppositeRun` builds one run of it as a model of its own, grey context that
 * Elmstead refers to (see ./culver-opposite and ./culver-opposite-far), placed turned a quarter turn so a run's own x runs along the street and its y away from it. The
 * middle run is as long as Culver Park's solid houses (Nos 1 to 5), from level with No 1's end wall (the terrace's own end wall, at Trafalgar Road) on; the street
 * continues (owner), so a faded run carries it on.
 *
 * GUESSES, to replace as they are known (the owner has given only that the houses are plain, like Trafalgar Road's): the road is 7 m kerb to kerb (as Picton Road's, opposite),
 * the far pavement 1.3 m wide (as the near one), the houses 8 m deep (as Trafalgar Road's), the ridge along the street, a gap of 10 mm over each party wall, a flat-roofed
 * extension of a few kinds at the rear of most houses (Trafalgar Road's kinds, in a fixed order) and a lawn behind each that is 17 m deep behind the first house and 10 m behind the fifth (owner), with a thin fence on each party line.
 *
 * Plan axes of the run's own frame: x along the street (Elmstead's plan y), y away from it, east from Elmstead (minus Elmstead's plan x, as its rotation of a quarter turn makes it).
 */
import {
  defineBuilding,
  deg,
  mm,
  pt,
  roof,
  riseOver,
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
import { backKerbX, frontWidth, terraceEndY } from "./street-pavement.js";
import {
  depth,
  extDepth,
  extensionKinds,
  houseWidth as trafalgarHouseWidth,
  gardenFenceHeight,
  seam,
} from "./trafalgar-terrace.js";

/** A house's width along the street: 6 m (owner). */
export const houseWidth = 6000;
/** GUESS: kerb to kerb, as Picton Road's across from Elmstead's terrace. */
export const roadWidth = 7000;
/** The house's front wall, outer face, in the run's own y: Culver Park's far kerb (minus its x), then the road, then the far pavement. */
export const frontY = -(Number(backKerbX) + roadWidth + Number(frontWidth));
export const rearY = frontY - depth;
const gardenFenceT = 50;
/** The pavement along the first end wall, as wide as Elmstead's own end wall's. */
const endPavement = 800;

/**
 * The terrace's end wall stands on the garden's boundary carried on (owner: the houses taper so the road keeps its width), as Trafalgar Road's terrace does (./trafalgar-terrace.ts): the line
 * from Elmstead's end wall's corner through the garden's rear corner, on past it, which slopes in towards the street's far end. Trafalgar Road is 7.5 m wide between this line and
 * its terrace's front, which follows it, so the first house is cut by it: as wide as the others along its front wall, and narrower behind.
 * `endLine(y)` is its place along the street (Elmstead's plan y) at the run's own y.
 */
export const endLine = (y: number) =>
  (Number(gardenTaper) * (-y - Number(coreW))) / (Number(gardenOuterX) - Number(coreW));
/** Where the terrace begins, as the run's own x: where the end line meets the front wall. */
export const startX = Math.round(endLine(frontY));
/** The plan x of the house boundary `n` houses on from the start. */
export const houseX = (n: number) => startX + n * houseWidth;
/** The houses in the middle run: enough to reach past house 5's end of Culver Park, at a boundary. */
export const houses = Math.ceil((Number(terraceEndY) - startX) / houseWidth);
/** How far the terrace carries on past the middle run, fading out: four houses. */
export const runOn = 4 * houseWidth;
export const middle = { from: houseX(0), to: houseX(houses) };
export const far = { from: middle.to, to: middle.to + runOn };

/**
 * The gardens behind the houses are not square to the street (owner): the rear boundary runs at an angle, so the garden behind the first house is 17 m deep, by the fifth it is
 * 10 m deep and by the eighth 8 m (the taper continues, owner). GUESS: each stretch is a straight line between those houses' start lines (1.75 m shallower with each house to the
 * fifth, then about 0.67 m), then level at 8 m along the faded run.
 */
const taper = [
  { house: 0, depth: 17000 },
  { house: 4, depth: 10000 },
  { house: 7, depth: 8000 },
];
export const gardenDepthAt = (x: number) => {
  const u = (x - startX) / houseWidth;
  const last = taper[taper.length - 1]!;
  if (u >= last.house) return last.depth;
  const i = taper.findIndex((t, k) => u >= t.house && u < taper[k + 1]!.house);
  const [a, b] = [taper[i]!, taper[i + 1]!];
  return Math.round(a.depth + ((b.depth - a.depth) * (u - a.house)) / (b.house - a.house));
};

/** A fixed hash of house n's place, so the extensions are the same every time the terrace is built, whichever run a house is in. */
const pick = (n: number) => ((Math.imul(n + 1000, 2654435761) >>> 0) >>> 8) % extensionKinds.length;
export interface Extension {
  house: number;
  xa: number;
  xb: number;
  height: number;
  kind: string;
}
/** Every house's extension along the middle and far runs, never the same kind as the house before. */
export const extensions: Extension[] = [];
let before = "";
for (let n = 0; n < houses + 4; n++) {
  let idx = pick(n);
  while (extensionKinds[idx]!.name === before) idx = (idx + 1) % extensionKinds.length;
  const kind = extensionKinds[idx]!;
  before = kind.name;
  if (kind.width === 0) continue;
  const xb = houseX(n + 1);
  // Trafalgar Road's kinds are fractions of its 5 m houses: the same fractions of ours.
  const width = (kind.width * houseWidth) / trafalgarHouseWidth;
  // The first house's extension stays inside its end wall.
  const xa = Math.max(xb - width, Math.ceil(endLine(rearY - extDepth)));
  extensions.push({ house: n, xa, xb, height: kind.height, kind: kind.name });
}

const p = (x: number, y: number) => pt(mm(Math.round(x)), mm(Math.round(y)));
const plane = (eaves: Parameters<typeof roofPlane>[2]["eaves"], outline: ReturnType<typeof p>[], id: string) =>
  roofPlane(id, outline, { eaves, eavesHeight: mm(eavesHeight), pitch: deg(pitch), thickness: mm(roofT) });

/** A gabled roof over the block between the run's x `a` and `b`, its ridge along the street, midway between its front and rear walls. A block at the start is cut along the end line. */
function blockRoof(id: string, a: number, b: number, start: boolean): Roof {
  const mid = (frontY + rearY) / 2;
  const at = (y: number) => (start ? endLine(y) : a);
  return roof(
    id,
    [
      // The front slope's eaves run -x along the front wall with the ridge to their left (-y); the rear slope's run +x with the ridge to their left (+y).
      plane(
        { start: p(b, frontY), end: p(at(frontY), frontY) },
        [p(b, mid), p(b, frontY), p(at(frontY), frontY), p(at(mid), mid)],
        `${id}-front`,
      ),
      plane(
        { start: p(at(rearY), rearY), end: p(b, rearY) },
        [p(at(mid), mid), p(at(rearY), rearY), p(b, rearY), p(b, mid)],
        `${id}-rear`,
      ),
    ],
    { name: "Terrace roof" },
  );
}

/** One run of the terrace, between two house boundaries (the run's x `from` and `to`), as a model of its own. */
export function culverOppositeRun(run: { from: number; to: number }, slug: string, name: string): BuildingModel {
  const { from, to } = run;
  const first = Math.round((from - startX) / houseWidth);
  const count = Math.round((to - from) / houseWidth);
  const lastBoundary = houseX(houses + 4);
  const bounds = Array.from({ length: count + 1 }, (_, i) => houseX(first + i));
  const spans = bounds.slice(1).map((x, i) => [bounds[i]!, x] as const);
  const isStart = (x: number) => x === startX;
  const isEnd = (x: number) => x === lastBoundary;
  // The front and rear walls of each house, a thin gap over each party wall (`seam`) so the houses are marked off on the facade by a line; the terrace's ends have none.
  const eaves = { thickness: mm(wallT), justification: "left" as const, height: mm(eavesHeight) };
  const walls: Wall[] = spans.flatMap(([a, b], i) => {
    const xa = (y: number) => (isStart(a) ? endLine(y) : a + seam / 2);
    const xb = isEnd(b) ? b : b - seam / 2;
    return [
      wall(`wall-${slug}-${i}-south`, p(xa(rearY), rearY), p(xb, rearY), eaves),
      wall(`wall-${slug}-${i}-north`, p(xb, frontY), p(xa(frontY), frontY), eaves),
    ];
  });
  // A wall across the block on each boundary: a party wall between neighbours, an end wall at each end of the terrace (an end wall's outer face on the line). The start's is along the end line.
  const dividers: Wall[] = bounds.flatMap((x, i) => {
    const start = isStart(x);
    const end = isEnd(x);
    if (x === to && !end) return []; // the next run's
    if (start) {
      // A profile must end at the wall's exact length, a whole number of mm, and a slanted wall's is not, in general: this one runs 20 mm into the front and rear walls at each end (inside them) and
      // is 390 mm across, so it is 7600 by 390, a whole 7610 long. It stands within 8 mm of the end line.
      const [fy, ry] = [frontY - wallT + 20, rearY + wallT - 20];
      const x0 = Math.round(endLine(fy) + 8);
      const x1 = x0 + 390;
      const length = 7610;
      const rise = (r: number) => riseOver(r, pitch);
      return [
        wall(`wall-${slug}-end-start`, p(x0, fy), p(x1, ry), {
          thickness: mm(wallT),
          justification: "left",
          profile: [
            { along: mm(0), up: mm(Math.round(eavesHeight + rise(wallT))) },
            { along: mm(Math.floor(length / 2)), up: mm(Math.round(eavesHeight + rise(depth / 2))) },
            { along: mm(length), up: mm(Math.round(eavesHeight + rise(wallT))) },
          ],
        }),
      ];
    }
    const id = `wall-${slug}-${end ? "end-far" : `party-${first + i}`}`;
    return [
      gableWall(
        id,
        x,
        end ? rearY + wallT : frontY - wallT,
        end ? frontY - wallT : rearY + wallT,
        depth,
        end ? "left" : "centre",
      ),
    ];
  });
  const mine = extensions.filter((e) => e.xa >= from && e.xb <= to);
  const extWalls = mine.flatMap((e, i) => {
    const w = box(
      `wall-${slug}-ext-${e.house}`,
      e.xa,
      e.xb,
      () => rearY - extDepth,
      () => rearY,
      "none",
      e.height,
    );
    // A neighbour whose east wall stands on this one's west line shares it, if that wall is as tall as this extension.
    const before = mine[i - 1];
    return before && before.xb === e.xa && before.height >= e.height ? [w.south, w.east] : [w.south, w.east, w.west];
  });
  const extRoofs: Slab[] = mine.map((e) =>
    slab(
      `slab-${slug}-ext-roof-${e.house}`,
      [p(e.xa, rearY - extDepth), p(e.xb, rearY - extDepth), p(e.xb, rearY), p(e.xa, rearY)],
      { thickness: mm(150), elevationOffset: mm(e.height + 150), name: "Extension flat roof" },
    ),
  );
  // Each house's garden: a lawn the house's width behind its rear wall, as deep as the angled boundary says at each party line (`gardenDepthAt`), with a thin fence along each party line between neighbours' gardens.
  const lawns: Slab[] = spans.map(([a, b], i) =>
    slab(
      `slab-${slug}-garden-${i}`,
      [
        p(isStart(a) ? endLine(rearY - gardenDepthAt(a)) : a, rearY - gardenDepthAt(a)),
        p(b, rearY - gardenDepthAt(b)),
        p(b, rearY),
        p(isStart(a) ? endLine(rearY) : a, rearY),
      ],
      {
        thickness: mm(100),
        material: "grass",
        name: "Garden",
      },
    ),
  );
  const fences: Wall[] = bounds
    .filter((x) => !isStart(x) && !isEnd(x) && x < to)
    .map((x, i) =>
      wall(`wall-${slug}-garden-fence-${i}`, p(x, rearY), p(x, rearY - gardenDepthAt(x)), {
        thickness: mm(gardenFenceT),
        justification: "centre",
        height: mm(gardenFenceHeight),
        name: "Garden fence",
      }),
    );
  // The pavement along the front, on the road side of the front wall: a plain paved slab 100 mm thick with its top at the street's level. The terrace's first run wraps it round the end wall,
  // 800 mm wide as Elmstead's is round its own, and on along the first garden (the end wall's line carried on).
  const front = frontY + Number(frontWidth);
  const wrap = isStart(from);
  const garden = rearY - gardenDepthAt(startX);
  const pavement = slab(
    `slab-${slug}-pavement`,
    wrap
      ? [
          p(endLine(garden) - endPavement, garden),
          p(endLine(garden), garden),
          p(endLine(frontY), frontY),
          p(to, frontY),
          p(to, front),
          p(endLine(front) - endPavement, front),
        ]
      : [p(from, frontY), p(to, frontY), p(to, front), p(from, front)],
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
        walls: [...walls, ...dividers, ...extWalls, ...fences],
        openings: [],
        rooms: [],
        slabs: [...lawns, ...extRoofs, pavement],
        // One roof for each house, a thin gap between neighbours' showing the party wall's top between them.
        roofs: spans.map(([a, b], i) =>
          blockRoof(`roof-${slug}-${i}`, isStart(a) ? a : a + seam / 2, isEnd(b) ? b : b - seam / 2, isStart(a)),
        ),
      },
    ],
  });
}
