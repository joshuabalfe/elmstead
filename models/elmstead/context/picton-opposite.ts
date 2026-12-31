/**
 * The terrace across Picton Road from Elmstead's, facing it: simple two-storey houses (owner's photo) each with a small front yard about 2 m deep behind a low wall, and a
 * bay on the front, two storeys high with a hipped lead-style roof over the ground-floor bay. No doors or windows, as on Trafalgar Road (./trafalgar-terrace.ts), whose
 * helpers it uses. It is not a model; `pictonOppositeRun` builds one run of it as a model of its own, grey context that Elmstead refers to (see ./picton-opposite and
 * ./picton-opposite-far), placed turned a quarter turn so a run's own x runs along the road and its y away from it. It is the first five houses of the terrace (owner),
 * from level with Elmstead's front corner on, the end wall at that end the terrace's own end; the street continues (owner), so a faded run carries it on.
 *
 * GUESSES, to replace as they are known (the owner has given the yard, the bay, and the two storeys): the road is 7 m kerb to kerb (owner: a metre wider than first guessed), the far pavement 1.3 m wide (as the near one),
 * the pavement wraps round the first end wall, 800 mm wide as Elmstead's end wall's, the garden behind each house 5 m deep behind the first, 10 m behind the fifth (owner), the houses 5.5 m wide (owner) and 8 m deep with Culver Park's walls, eaves and pitch (./back-street.ts), the ridge along the road, the yard walls 150 mm thick and 1 m high, the bay
 * 2.4 m wide across its front, projecting 600 mm with 500 mm splays and standing at the party-wall end of each frontage, the door's place beside it.
 *
 * Plan axes of the run's own frame: x along the road (Picton Road's plan y), y away from it, west from Elmstead (minus Picton Road's plan x).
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
import { streetFloor } from "../shared.js";
import { box, eavesHeight, gableWall, pitch, roofT, wallT } from "./back-street.js";
import { frontWidth, kerbX } from "./street-pavement.js";
import { gardenWallHeight } from "./trafalgar-terrace.js";

/** GUESS: kerb to kerb. */
export const roadWidth = 7000;
/** The near kerb, in the run's own y: Elmstead's pavement is outside it. */
export const nearKerb = -Number(kerbX);
/** The far pavement, as wide as the near one. */
export const farPavementWidth = Number(frontWidth);
/** Where the yard starts: the far pavement's outer edge. */
export const yardY = nearKerb + roadWidth + farPavementWidth;
/** About 2 m deep (owner): the yard's depth, from its front wall to the house's front wall. */
export const yardDepth = 2000;
/** The house's front wall, outer face. */
export const frontY = yardY + yardDepth;
/** GUESS: front wall to rear wall, as the Culver Park houses'. */
export const depth = 8000;
export const rearY = frontY + depth;
/** GUESS: a house's frontage, along the road. */
export const houseWidth = 5500;
/** GUESS: the gap between one house's roof and walls and the next's, over the party wall, as the other terraces have. */
export const seam = 10;
/** The pavement along the first end wall, as wide as Elmstead's own end wall's. */
const endPavement = 800;
/**
 * The gardens behind the houses are not square to the road (owner): the rear boundary runs at an angle, so the garden behind the first house is 5 m deep and by the fifth it
 * is 10 m deep. GUESS: it is a straight line, 1.25 m deeper with each house, carried on into the faded run; a house's garden is as deep at each party line as the line says.
 */
export const gardenDepthFirst = 5000;
export const gardenGrowth = 1250;
/** How deep the garden is behind the rear wall at the run's own x. */
export const gardenDepthAt = (x: number) => gardenDepthFirst + (gardenGrowth * x) / houseWidth;
/**
 * The rear extension of each house (owner): gabled, about two thirds of the house's width, its ridge running back from the rear wall and its gable end at the back, standing against
 * the house's east party wall. It runs back 80% of the garden's depth (owner), measured at the middle of the house, so it is deeper along the terrace as the garden is. GUESS: its eaves are as low as lets its ridge stand no higher than the main roof's eaves where it meets the rear wall, so
 * it reads as a lower return under the main roof; its roof has the main roof's pitch.
 */
export const extWidth = 3667;
/** How far of the garden's depth the extension runs. */
export const extShare = 0.8;
/** How deep the extension of the house whose east party line is at x is: `extShare` of the garden's depth behind the middle of that house. */
export const extDepthFor = (x: number) => Math.round(extShare * gardenDepthAt(x - houseWidth / 2));
export const extEaves = Math.round(eavesHeight - Math.tan((pitch * Math.PI) / 180) * (extWidth / 2));
const gardenFenceHeight = 1800;
const gardenFenceT = 50;
const yardWallT = 150;
const yardWallHeight = 1000;
/** GUESS: the bay's width across its front, projection and the splay's run along the road. */
export const bayWidth = 2400;
export const bayProjection = 600;
export const baySplay = 500;
/** GUESS: where the bay stands along a frontage, from its party wall. */
export const bayOffset = 300;
const bayWallT = 150;
/** The ground-floor bay's walls and its canopy's eaves, above the street; the first-floor bay stands on top, its floor at the same height. */
export const bayStorey = 2700;
const upperBayHeight = 1900;
/** GUESS: how far the faded run carries the terrace on, and the first five houses (owner) the middle run holds. */
export const houses = 5;
export const runOn = 4 * houseWidth;
export const middle = { from: 0, to: houses * houseWidth };
export const far = { from: middle.to, to: middle.to + runOn };

const p = (x: number, y: number) => pt(mm(Math.round(x)), mm(Math.round(y)));
const plane = (
  eaves: Parameters<typeof roofPlane>[2]["eaves"],
  outline: ReturnType<typeof p>[],
  id: string,
  eavesH: number,
) => roofPlane(id, outline, { eaves, eavesHeight: mm(eavesH), pitch: deg(pitch), thickness: mm(roofT) });

/** A gabled roof over a house between plan x `a` and `b`, its ridge along the road midway between its front and rear walls. */
function houseRoof(id: string, a: number, b: number): Roof {
  const mid = (frontY + rearY) / 2;
  return roof(
    id,
    [
      // The front slope's eaves run +x along the front wall with the ridge to their left (+y); the rear slope's run -x along the rear wall with the ridge to their left (-y).
      plane(
        { start: p(a, frontY), end: p(b, frontY) },
        [p(a, mid), p(a, frontY), p(b, frontY), p(b, mid)],
        `${id}-front`,
        eavesHeight,
      ),
      plane(
        { start: p(b, rearY), end: p(a, rearY) },
        [p(b, mid), p(b, rearY), p(a, rearY), p(a, mid)],
        `${id}-rear`,
        eavesHeight,
      ),
    ],
    { name: "House roof" },
  );
}

/** The corners of a house's bay along its front: the two where it meets the front wall and the two on its face. */
function bayCorners(a: number) {
  const x0 = a + bayOffset;
  const x1 = x0 + bayWidth;
  return [
    p(x0, frontY),
    p(x0 + baySplay, frontY - bayProjection),
    p(x1 - baySplay, frontY - bayProjection),
    p(x1, frontY),
  ];
}

/** A hipped roof over a bay: the front plane and a splay each side, meeting along hips that run at equal pitch from the face's corners to the wall. */
function bayRoof(id: string, a: number, eavesH: number): Roof {
  const c = bayCorners(a);
  const [c0, c1, c2, c3] = [c[0]!, c[1]!, c[2]!, c[3]!];
  const [x1, x2] = [Number(c1.x), Number(c2.x)];
  const reach = Math.hypot(baySplay, bayProjection) - baySplay;
  const h1 = p(x1 + reach, frontY);
  const h2 = p(x2 - reach, frontY);
  return roof(
    id,
    [
      plane({ start: c1, end: c2 }, [h1, c1, c2, h2], `${id}-front`, eavesH),
      plane({ start: c0, end: c1 }, [c0, c1, h1], `${id}-west`, eavesH),
      plane({ start: c2, end: c3 }, [c2, c3, h2], `${id}-east`, eavesH),
    ],
    { name: "Bay roof" },
  );
}

/** The bay's three walls, each with its outer face on the line, the body inside it. */
function bayWalls(id: string, a: number, height: number): Wall[] {
  const c = bayCorners(a);
  return [0, 1, 2].map((i) =>
    wall(`${id}-${i}`, c[i]!, c[i + 1]!, {
      thickness: mm(bayWallT),
      justification: "left",
      height: mm(height),
      name: "Bay",
    }),
  );
}

/** One run of the terrace, between two house boundaries (the run's own x `from` and `to`), as a model of its own. */
export function pictonOppositeRun(run: { from: number; to: number }, slug: string, name: string): BuildingModel {
  const { from, to } = run;
  const first = middle.from;
  const last = far.to;
  const bounds: number[] = [];
  for (let x = from; x <= to; x += houseWidth) bounds.push(x);
  const spans = bounds.slice(1).map((x, i) => [bounds[i]!, x] as const);
  // The front and rear walls of each house, a thin gap between neighbours' (`seam`, over the party wall) so the houses are marked off on the facade by a line.
  const walls: Wall[] = spans.flatMap(([a, b], i) => {
    const w = box(
      `wall-${slug}-${i}`,
      a === first ? a : a + seam / 2,
      b === last ? b : b - seam / 2,
      () => frontY,
      () => rearY,
      "y",
    );
    return [w.south, w.north];
  });
  // A wall across the block on each house boundary: a party wall between neighbours, and an end wall at each end of the terrace, so nobody can see in.
  // The faded run's near end is the first run's far end: the first run owns that boundary's walls.
  const owned = (x: number) => x !== from || from === first;
  const dividers: Wall[] = bounds.flatMap((x, i) => {
    if (!owned(x)) return [];
    const west = x === first;
    const east = x === last;
    const id = `wall-${slug}-${west ? "end-west" : east ? "end-east" : `party-${i}`}`;
    // An end wall stands inside the block, its outer face on the end line; a party wall on the boundary. Running -y puts the body on +x, +y on -x.
    return [
      gableWall(
        id,
        x,
        east ? frontY + wallT : rearY - wallT,
        east ? rearY - wallT : frontY + wallT,
        depth,
        west || east ? "left" : "centre",
      ),
    ];
  });
  // The yard: a low wall along the pavement's edge and one on each party line, in front of the house.
  const yardWalls: Wall[] = [
    ...spans.map(([a, b], i) =>
      wall(`wall-${slug}-yard-${i}`, p(a, yardY), p(b, yardY), {
        thickness: mm(yardWallT),
        justification: "centre",
        height: mm(yardWallHeight),
        name: "Yard wall",
      }),
    ),
    ...bounds.flatMap((x, i) =>
      owned(x)
        ? [
            wall(`wall-${slug}-yard-side-${i}`, p(x, yardY), p(x, frontY), {
              thickness: mm(yardWallT),
              justification: "centre",
              height: mm(yardWallHeight),
              name: "Yard wall",
            }),
          ]
        : [],
    ),
  ];
  // Each house's garden: a lawn behind its rear wall out to the angled boundary, a thin fence along each party line and along the first end of the terrace.
  const lawns: Slab[] = spans.map(([a, b], i) =>
    slab(
      `slab-${slug}-garden-${i}`,
      [p(a, rearY), p(b, rearY), p(b, rearY + gardenDepthAt(b)), p(a, rearY + gardenDepthAt(a))],
      { thickness: mm(100), material: "grass", name: "Garden" },
    ),
  );
  const fences: Wall[] = bounds
    // The faded run's near end is the first run's far end, whose fence it would double.
    .filter((x) => x !== last && (x !== from || from === first))
    .map((x, i) =>
      wall(
        `wall-${slug}-garden-fence-${i}`,
        p(x, rearY + (x === first ? 0 : extDepthFor(x))),
        p(x, rearY + gardenDepthAt(x)),
        {
          thickness: mm(gardenFenceT),
          justification: "centre",
          height: mm(gardenFenceHeight),
          name: "Garden fence",
        },
      ),
    );
  // The rear wall across the foot of the gardens (owner): one for each house along the angled boundary, its body inside the garden.
  const rearWalls: Wall[] = spans.map(([a, b], i) =>
    wall(`wall-${slug}-garden-rear-${i}`, p(a, rearY + gardenDepthAt(a)), p(b, rearY + gardenDepthAt(b)), {
      thickness: mm(wallT),
      justification: "right",
      height: mm(gardenWallHeight),
      name: "Garden wall",
    }),
  );
  // The extensions: three walls each (the fourth would stand against the rear wall), the gable end at the back, and a gabled roof along the ridge.
  const extensions = spans.map(([, b], i) => {
    const xb = b === last ? b : b - seam / 2;
    return { i, xa: xb - extWidth, xb, extDepth: extDepthFor(b) };
  });
  const extWalls: Wall[] = extensions.flatMap(({ i, xa, xb, extDepth }) => {
    const w = box(
      `wall-${slug}-ext-${i}`,
      xa,
      xb,
      () => rearY,
      () => rearY + extDepth,
      "x",
      extEaves,
    );
    // The box insets its side walls by a wall's thickness at both ends, for the south wall that stands against the rear wall instead: so the side walls are built here, from the
    // rear wall's outer face to the back wall's inner face, the body inside.
    const side = (id: string, from: [number, number], to: [number, number]) =>
      wall(`wall-${slug}-ext-${i}-${id}`, p(...from), p(...to), {
        thickness: mm(wallT),
        justification: "left",
        height: mm(extEaves),
        name: "Extension wall",
      });
    return [
      side("east", [xb, rearY], [xb, rearY + extDepth - wallT]),
      w.north,
      side("west", [xa, rearY + extDepth - wallT], [xa, rearY]),
    ];
  });
  const extRoofs: Roof[] = extensions.map(({ i, xa, xb, extDepth }) => {
    const mid = (xa + xb) / 2;
    const end = rearY + extDepth;
    // The west slope's eaves run -y with the ridge to their left (+x); the east slope's run +y with the ridge to their left (-x).
    return roof(
      `roof-${slug}-ext-${i}`,
      [
        plane(
          { start: p(xa, end), end: p(xa, rearY) },
          [p(mid, end), p(xa, end), p(xa, rearY), p(mid, rearY)],
          `roof-${slug}-ext-${i}-west`,
          extEaves,
        ),
        plane(
          { start: p(xb, rearY), end: p(xb, end) },
          [p(mid, rearY), p(xb, rearY), p(xb, end), p(mid, end)],
          `roof-${slug}-ext-${i}-east`,
          extEaves,
        ),
      ],
      { name: "Extension roof" },
    );
  });
  const ground = spans.flatMap(([a], i) => bayWalls(`wall-${slug}-bay-${i}`, a, bayStorey));
  const upper = spans.flatMap(([a], i) => bayWalls(`wall-${slug}-bay-up-${i}`, a, upperBayHeight));
  const pavement: Slab = slab(
    `slab-${slug}-pavement`,
    // The first run's pavement turns the terrace's first corner and runs back along its end wall, as Elmstead's does round its own.
    from === first
      ? [
          p(-endPavement, nearKerb + roadWidth),
          p(to, nearKerb + roadWidth),
          p(to, yardY),
          p(0, yardY),
          p(0, rearY + gardenDepthAt(0)),
          p(-endPavement, rearY + gardenDepthAt(0)),
        ]
      : [p(from, nearKerb + roadWidth), p(to, nearKerb + roadWidth), p(to, yardY), p(from, yardY)],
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
        walls: [...walls, ...dividers, ...yardWalls, ...fences, ...rearWalls, ...extWalls, ...ground],
        openings: [],
        rooms: [],
        slabs: [pavement, ...lawns],
        // One roof for each house, a thin gap between neighbours', and a hipped one over each ground-floor bay.
        roofs: [
          ...spans.map(([a, b], i) =>
            houseRoof(`roof-${slug}-${i}`, a === first ? a : a + seam / 2, b === last ? b : b - seam / 2),
          ),
          ...extRoofs,
          ...spans.map(([a], i) => bayRoof(`roof-${slug}-bay-${i}`, a, bayStorey)),
        ],
      },
      {
        id: `storey-${slug}-first`,
        name: `${name} first floor`,
        elevation: mm(Number(streetFloor.elevation) + bayStorey),
        walls: upper,
        openings: [],
        rooms: [],
        slabs: [],
        roofs: spans.map(([a], i) => bayRoof(`roof-${slug}-bay-up-${i}`, a, upperBayHeight)),
      },
    ],
  });
}
