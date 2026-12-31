/**
 * The terrace across Culver Park from its houses, facing them: very simple plain two-storey houses with no doors, windows, bays or other detail (owner), as on Trafalgar Road
 * (./trafalgar-terrace.ts), whose walls, roof and extensions it follows. It is not a model; `culverOppositeRun` builds one run of it as a model of its own, grey context that
 * Elmstead refers to (see ./culver-opposite and ./culver-opposite-far), placed turned a quarter turn so a run's own x runs along the street and its y away from it. The
 * middle run is as long as Culver Park's solid houses (Nos 1 to 5), from level with No 1's end wall (the terrace's own end wall, at Trafalgar Road) on; the street
 * continues (owner), so a faded run carries it on.
 *
 * GUESSES, to replace as they are known (the owner has given only that the houses are plain, like Trafalgar Road's, the road 5 m wide and the pavements 800 mm, the far one as the near one): the houses 8 m deep (as Trafalgar Road's), the ridge along the street, a gap of 10 mm over each party wall, a gabled
 * extension at the rear of each house (owner, as across Picton Road) and a lawn behind each that is 17 m deep behind the first house and 10 m behind the fifth (owner), with a thin fence on each party line behind the extensions.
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
import { box, eavesHeight, gableWall, gatePierLength, gateWidth, pitch, roofT, wallT } from "./back-street.js";

export { gatePierLength, gateWidth };
import { backKerbX, culverFrontWidth, terraceEndY } from "./street-pavement.js";
import { depth, gardenFenceHeight, gardenWallHeight, seam } from "./trafalgar-terrace.js";

/** A house's width along the street: 6 m (owner). */
export const houseWidth = 6000;
/** Kerb to kerb: 5 m (owner). */
export const roadWidth = 5000;
/** The house's front wall, outer face, in the run's own y: Culver Park's far kerb (minus its x), then the road, then the far pavement. */
export const frontY = -(Number(backKerbX) + roadWidth + Number(culverFrontWidth));
export const rearY = frontY - depth;
const gardenFenceT = 50;
/** The garden walls along the back and the end side: 2.2 m (owner). */
export { gardenWallHeight };
// The gate gap in the end garden's side wall is 3.5 m wide (owner), the same as No 1 Culver Park's, and the pier beside it 700 mm long (a guess): both are No 1's (./back-street.ts).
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

/**
 * The rear extension of each house (owner), as on the terrace across Picton Road (./picton-opposite.ts): gabled, two thirds of the house's width, 6 m deep, its ridge running back from
 * the rear wall and its gable end at the back, standing against the house's west party wall. GUESS: its eaves are as low as lets its ridge stand no higher than the main roof's eaves
 * where it meets the rear wall, so it reads as a lower return under the main roof; its roof has the main roof's pitch.
 */
export const extWidth = (houseWidth * 2) / 3;
export const extDepth = 6000;
export const extEaves = Math.round(eavesHeight - Math.tan((pitch * Math.PI) / 180) * (extWidth / 2));

const p = (x: number, y: number) => pt(mm(Math.round(x)), mm(Math.round(y)));
const plane = (
  eaves: Parameters<typeof roofPlane>[2]["eaves"],
  outline: ReturnType<typeof p>[],
  id: string,
  eavesH: number = eavesHeight,
) => roofPlane(id, outline, { eaves, eavesHeight: mm(eavesH), pitch: deg(pitch), thickness: mm(roofT) });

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
  // The extensions: three walls each (the fourth would stand against the rear wall), the gable end at the back, and a gabled roof along the ridge.
  // The first house's stands against its end wall's inner face, where it meets the rear wall (the end wall slants away behind it, so it sinks into the wall there, out of sight).
  const extensions = spans.map(([a], i) => {
    const xa = isStart(a) ? Math.ceil(endLine(rearY)) + wallT : a + seam / 2;
    return { i, xa, xb: xa + extWidth, house: first + i };
  });
  const extWalls: Wall[] = extensions.flatMap(({ house, xa, xb }) => {
    const w = box(
      `wall-${slug}-ext-${house}`,
      xa,
      xb,
      () => rearY - extDepth,
      () => rearY,
      "x",
      extEaves,
    );
    // The box insets its side walls by a wall's thickness at both ends, for the north wall that stands against the rear wall instead: so the side walls are built here, from the rear
    // wall's outer face to the back wall's inner face, the body inside.
    const side = (id: string, from: [number, number], to: [number, number]) =>
      wall(`wall-${slug}-ext-${house}-${id}`, p(...from), p(...to), {
        thickness: mm(wallT),
        justification: "left",
        height: mm(extEaves),
        name: "Extension wall",
      });
    return [
      side("east", [xb, rearY - extDepth + wallT], [xb, rearY]),
      w.south,
      side("west", [xa, rearY], [xa, rearY - extDepth + wallT]),
    ];
  });
  const extRoofs: Roof[] = extensions.map(({ house, xa, xb }) => {
    const mid = (xa + xb) / 2;
    const end = rearY - extDepth;
    const id = `roof-${slug}-ext-${house}`;
    // The west slope's eaves run -y with the ridge to their left (+x); the east slope's run +y with the ridge to their left (-x).
    return roof(
      id,
      [
        plane(
          { start: p(xa, rearY), end: p(xa, end) },
          [p(mid, rearY), p(xa, rearY), p(xa, end), p(mid, end)],
          `${id}-west`,
          extEaves,
        ),
        plane(
          { start: p(xb, end), end: p(xb, rearY) },
          [p(mid, end), p(xb, end), p(xb, rearY), p(mid, rearY)],
          `${id}-east`,
          extEaves,
        ),
      ],
      { name: "Extension roof" },
    );
  });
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
      wall(`wall-${slug}-garden-fence-${i}`, p(x, rearY - extDepth), p(x, rearY - gardenDepthAt(x)), {
        thickness: mm(gardenFenceT),
        justification: "centre",
        height: mm(gardenFenceHeight),
        name: "Garden fence",
      }),
    );
  // The boundary walls (owner): a wall along the back of every garden, on the angled rear boundary (its outer face on the line, the body inside the garden), and the first run's along the side
  // of the end garden, on the end line carried on, so the terrace's end garden is enclosed. 2.2 m high (owner) and as thick as the house walls.
  const sideY = (n: number) => rearY - extDepth - n;
  const sideWall = (id: string, y0: number, y1: number) =>
    wall(`wall-${slug}-garden-side-${id}`, p(endLine(y0), y0), p(endLine(y1), y1), {
      thickness: mm(wallT),
      justification: "left",
      height: mm(gardenWallHeight),
      name: "Garden wall",
    });
  const garden0 = rearY - gardenDepthAt(startX);
  const sideWalls = [
    sideWall("long", sideY(0), garden0 + gatePierLength + gateWidth),
    sideWall("pier", garden0 + gatePierLength, garden0),
  ];
  const gardenWalls: Wall[] = [
    ...spans.map(([a, b], i) => {
      const start = isStart(a);
      return wall(
        `wall-${slug}-garden-rear-${first + i}`,
        p(start ? endLine(rearY - gardenDepthAt(a)) : a, rearY - gardenDepthAt(a)),
        p(b, rearY - gardenDepthAt(b)),
        { thickness: mm(wallT), justification: "left", height: mm(gardenWallHeight), name: "Garden wall" },
      );
    }),
    // The side wall has a gate gap (owner), as No 1 Culver Park's has (./back-street.ts): the long wall from behind the end house's extension to near the garden's rear, then the gap, then a short pier at the rear corner. Two walls, not an opening, as the gap is open above.
    ...(isStart(from) ? sideWalls : []),
  ];
  // The pavement along the front, on the road side of the front wall: a plain paved slab 100 mm thick with its top at the street's level. The terrace's first run wraps it round the end wall,
  // 800 mm wide as Elmstead's is round its own, and on along the first garden (the end wall's line carried on).
  const front = frontY + Number(culverFrontWidth);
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
        walls: [...walls, ...dividers, ...extWalls, ...fences, ...gardenWalls],
        openings: [],
        rooms: [],
        slabs: [...lawns, pavement],
        // One roof for each house, a thin gap between neighbours' showing the party wall's top between them.
        roofs: [
          ...spans.map(([a, b], i) =>
            blockRoof(`roof-${slug}-${i}`, isStart(a) ? a : a + seam / 2, isEnd(b) ? b : b - seam / 2, isStart(a)),
          ),
          ...extRoofs,
        ],
      },
    ],
  });
}
