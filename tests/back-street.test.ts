/**
 * The street behind Elmstead, house 1 (models/elmstead/context/01-culver-park): Elmstead's plot continued, a main house about 8 m deep tapering with the
 * plot, with a gable at the end of the terrace, a 3.5 x 6.5 m two-storey extension with its gable to the rear, and patio over the rest of the plot (owner).
 */
import { describe, expect, it } from "vitest";
import houseSource from "../models/elmstead/context/01-culver-park/index.js";
import house2 from "../models/elmstead/context/02-culver-park/index.js";
import house3 from "../models/elmstead/context/03-culver-park/index.js";
import house4 from "../models/elmstead/context/04-culver-park/index.js";
import house5 from "../models/elmstead/context/05-culver-park/index.js";
import elmsteadSource from "../models/elmstead/index.js";
import { gardenOuterX } from "../models/elmstead/garden.js";
import { houseDepth } from "../models/elmstead/context/picton-road-terrace.js";
import { coreD } from "../models/elmstead/shared.js";
import { BuildingModelSchema } from "../src/shared/schema/schema.js";

const houses = [house2, house3, house4, house5];
const parse = (source: unknown) => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const storey = parse(houseSource).storeys[0]!;
const paving = storey.slabs.find((s) => s.material === "paving")!.outline;
/** Where a wall's outer faces stand: the extent of the walls' own lines, plus their thickness on the outside. */
const wallExtent = (prefix: string) => {
  const walls = storey.walls.filter((w) => w.id.startsWith(prefix));
  const xs = walls.flatMap((w) => [w.start.x, w.end.x]);
  const ys = walls.flatMap((w) => [w.start.y, w.end.y]);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
};

describe("the street behind, house 1", () => {
  it("is placed at Elmstead's origin", () => {
    const ref = (parse(elmsteadSource).context ?? []).find((c) => c.model === "01-culver-park");
    expect(ref).toMatchObject({ at: { x: 0, y: 0 }, rotation: 0 });
  });

  it("has Elmstead's plot continued: 7.4 m wide at Elmstead's rear wall, about 6 m at the street, 25.5 m long", () => {
    const xs = paving.map((p) => p.x);
    expect(Math.min(...xs)).toBe(gardenOuterX);
    expect(Math.max(...xs) - Math.min(...xs)).toBe(25500);
    const widthAt = (x: number) => {
      const ys = paving.filter((p) => p.x === x).map((p) => p.y);
      return Math.max(...ys) - Math.min(...ys);
    };
    expect(widthAt(gardenOuterX)).toBe(7400);
    expect(widthAt(Math.max(...xs))).toBeGreaterThan(6000);
    expect(widthAt(Math.max(...xs))).toBeLessThan(6100);
    // The party line stays straight.
    expect(Math.max(...paving.map((p) => p.y))).toBe(coreD);
  });

  it("has a main house 8 m deep at the front of the plot, its end wall along the tapered boundary", () => {
    const main = wallExtent("wall-back-1-main");
    const frontX = Math.max(...paving.map((p) => p.x));
    expect(main.maxX).toBe(frontX);
    // 7995 mm, not 8000: with its 400 mm drop along the boundary the end wall is a whole 8005 mm, which a gable's profile needs.
    expect(main.maxX - main.minX).toBe(7995);
    // The end wall's line is the plot's tapered edge: at the street it is the paving's low corner, and it is not square to the house.
    const end = storey.walls.find((w) => w.id === "wall-back-1-main-south")!;
    const edgeAtStreet = paving.find((p) => p.x === frontX && p.y < coreD - 1000)!;
    expect(end.end.y).toBe(edgeAtStreet.y);
    expect(end.end.y).not.toBe(end.start.y);
    // So the house is about 6 m wide at the front, and wider behind.
    expect(coreD - end.end.y).toBeGreaterThan(6000);
    expect(coreD - end.end.y).toBeLessThan(6100);
    expect(coreD - end.start.y).toBeGreaterThan(coreD - end.end.y);
  });

  it("has an extension 3.5 m wide and about 6.5 m deep on the end side, its end wall on the boundary too", () => {
    const main = storey.walls.find((w) => w.id === "wall-back-1-main-south")!;
    const south = storey.walls.find((w) => w.id === "wall-back-1-ext-south")!;
    const north = storey.walls.find((w) => w.id === "wall-back-1-ext-north")!;
    expect(south.end.x - south.start.x).toBe(6475);
    expect(south.end.x).toBe(main.start.x);
    // Where it joins the house its end wall meets the house's, and it stays 3.5 m wide beside the boundary.
    expect(south.end.y).toBe(main.start.y);
    expect(north.start.y - south.end.y).toBe(3500);
    expect(north.end.y - south.start.y).toBe(3500);
  });

  it("has gable ends at the end of the terrace and a roof over the extension whose gable faces the rear", () => {
    const profiled = storey.walls.filter((w) => w.profile !== undefined).map((w) => w.id);
    expect(profiled).toEqual(
      expect.arrayContaining(["wall-back-1-main-south", "wall-back-1-main-north", "wall-back-1-ext-west"]),
    );
    expect(storey.roofs?.map((r) => r.id)).toEqual(["roof-back-1-main", "roof-back-1-ext"]);
  });
});

describe("the end walls along the boundary", () => {
  it("stand on the plot's side of the boundary, within 30 mm of it, and are whole mm long", () => {
    const low = (x: number) => {
      const a = paving.find((p) => p.x === gardenOuterX && p.y < coreD - 1000)!;
      const b = paving.find((p) => p.x === Math.max(...paving.map((q) => q.x)) && p.y < coreD - 1000)!;
      return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
    };
    for (const id of ["wall-back-1-main-south", "wall-back-1-ext-south"]) {
      const w = storey.walls.find((x) => x.id === id)!;
      for (const e of [w.start, w.end]) {
        // Inside the plot (higher y than the boundary) by at most 30 mm.
        expect(e.y - low(e.x)).toBeLessThanOrEqual(30);
        expect(e.y - low(e.x)).toBeGreaterThanOrEqual(-1);
      }
      const length = Math.hypot(w.end.x - w.start.x, w.end.y - w.start.y);
      expect(Math.abs(length - Math.round(length))).toBeLessThan(1e-6);
    }
  });
});

describe("the stone boundary wall", () => {
  const walls = ["wall-back-1-boundary-long", "wall-back-1-boundary-pier"].map((id) =>
    storey.walls.find((w) => w.id === id)!,
  );
  it("is two stone walls along the boundary, from Elmstead's rear wall to the extension, with a 3.5 m gate gap between them", () => {
    const [long, pier] = walls as [(typeof walls)[0], (typeof walls)[0]];
    expect(long.material).toBe("stone");
    expect(pier.material).toBe("stone");
    expect(long.start.x).toBe(gardenOuterX);
    // The pier ends at the extension's rear wall, and the gap between the walls is the gate.
    const extWest = storey.walls.find((w) => w.id === "wall-back-1-ext-west")!;
    expect(pier.end.x).toBe(extWest.start.x);
    expect(pier.start.x - long.end.x).toBe(3500);
    // No opening: the gap is just the space between them.
    expect(storey.openings.filter((o) => "wallId" in o && walls.some((w) => w.id === o.wallId))).toEqual([]);
  });
});

const ROOFS: Record<number, string[]> = {
  2: ["roof-back-2-main", "roof-back-2-ext", "roof-back-2-side"],
  3: ["roof-back-3-main", "roof-back-3-ext", "roof-back-3-single", "roof-back-3-shed"],
  4: ["roof-back-4-main", "roof-back-4-shed"],
  5: ["roof-back-5-main", "roof-back-5-ext", "roof-back-5-side", "roof-back-5-shed"],
};

describe("the street behind, houses 2 to 5", () => {
  const sources = [houseSource, ...houses] as const;
  const models = sources.map((source) => parse(source).storeys[0]!);
  const pavingOf = (s: (typeof models)[number]) => s.slabs.find((x) => x.material === "paving")!.outline;
  const yRange = (s: (typeof models)[number]) => {
    const ys = pavingOf(s).map((p) => p.y);
    return [Math.min(...ys), Math.max(...ys)] as const;
  };

  it("are each placed at Elmstead's origin", () => {
    const refs = parse(elmsteadSource).context ?? [];
    for (const model of ["02-culver-park", "03-culver-park", "04-culver-park", "05-culver-park"])
      expect(refs.find((c) => c.model === model)).toMatchObject({ at: { x: 0, y: 0 }, rotation: 0 });
  });

  it("have straight plots one Picton Road frontage wide, each beside the last from the party line, 25.5 m long", () => {
    for (const [i, s] of models.slice(1).entries()) {
      const [low, high] = yRange(s);
      expect(low).toBe(coreD + i * houseDepth);
      expect(high - low).toBe(houseDepth);
      const xs = pavingOf(s).map((p) => p.x);
      expect(Math.min(...xs)).toBe(gardenOuterX);
      expect(Math.max(...xs) - Math.min(...xs)).toBe(25500);
    }
  });

  it("are house 1 copied, house 2 apart: an 8 m main house at the street under a gabled roof", () => {
    for (const [i, s] of models.slice(1).entries()) {
      const n = i + 2;
      const get = (id: string) => s.walls.find((w) => w.id === `wall-back-${n}-${id}`)!;
      const [low] = yRange(s);
      expect(get("main-south").end.x - get("main-south").start.x).toBe(8000);
      // Only houses 2 to 5 have extensions, read off the owner's photo; the others have none yet.
      expect(s.walls.some((w) => w.id.includes("-ext"))).toBe(n <= 5);
      expect(s.openings.some((o) => o.id.includes("ext-"))).toBe(n <= 5);
      // The end wall is a party wall on the plot's low line.
      expect(get("main-south").start.y).toBe(low + 5); // a 5 mm verge in from the party line
      expect(get("main-south").profile).toBeDefined();
      expect(s.roofs?.map((r) => r.id)).toEqual(ROOFS[n]);
      // Between others: no end windows and no stone wall.
      expect(s.walls.some((w) => w.material === "stone")).toBe(false);
      expect(s.openings.some((o) => o.id.includes("end-"))).toBe(false);
    }
  });

  it("have a party fence on the high-y line, from the plot's rear edge to the house's own rear wall", () => {
    for (const [i, s] of models.entries()) {
      const n = i + 1;
      const fence = s.walls.find((w) => w.id === `wall-back-${n}-party-fence`)!;
      const [, high] = yRange(s);
      expect(fence).toMatchObject({ thickness: 50, height: 3000, justification: "right" });
      expect(fence.start).toEqual({ x: gardenOuterX, y: high });
      expect(fence.end.y).toBe(high);
      // It runs to the main house's rear wall, but every house's stops where the extensions' rear walls begin, level with each other, on the line.
      const ext2 = models[1]!.walls.find((w) => w.id === "wall-back-2-ext-west")!;
      expect(fence.end.x).toBe(ext2.start.x);
    }
  });
});

describe("house 2, from the owner's photo", () => {
  const s = models2();
  function models2() {
    return parse(house2).storeys[0]!;
  }
  it("has a two-storey extension on the low-y side with glazed double doors under a window, its gable to the rear", () => {
    const ext = s.walls.find((w) => w.id === "wall-back-2-ext-west")!;
    expect(ext.profile).toBeDefined();
    const ids = s.openings.map((o) => o.id);
    expect(ids).toEqual(expect.arrayContaining(["door-back-2-ext-rear", "window-back-2-ext-rear-first"]));
    expect(ids).not.toContain("window-back-2-ext-rear-ground");
    expect(s.openings.find((o) => o.id === "door-back-2-ext-rear")).toMatchObject({ wallId: ext.id, width: 1800 });
  });

  it("has the two-storey extension two thirds of the plot's width and a single-storey one filling the rest, as deep", () => {
    const get = (id: string) => s.walls.find((w) => w.id === `wall-back-2-${id}`)!;
    const low = coreD;
    const twoThirds = Math.round((houseDepth * 2) / 3);
    expect(get("ext-north").start.y - low).toBe(twoThirds);
    // The single-storey one runs from the two-storey one's north wall to the party line, over the same depth.
    expect(get("side-west").end.y).toBe(low + twoThirds);
    expect(get("side-west").start.y).toBe(low + houseDepth - 220);
    expect(get("side-north").start.x - get("side-north").end.x).toBe(6500);
    expect(get("side-north").height).toBe(2600);
    expect(get("side-west").start.x).toBe(get("ext-west").start.x);
    expect(s.roofs?.map((r) => r.id)).toEqual(["roof-back-2-main", "roof-back-2-ext", "roof-back-2-side"]);
  });
});

describe("house 3, from the owner's photo", () => {
  const s = parse(house3).storeys[0]!;
  const get = (id: string) => s.walls.find((w) => w.id === `wall-back-3-${id}`)!;

  it("has a two-storey extension across the plot's whole width, its gable to the rear with three windows", () => {
    expect(get("ext-north").start.y - get("ext-south").start.y).toBe(houseDepth);
    expect(get("ext-west").profile).toBeDefined();
    expect(s.openings.filter((o) => o.id.startsWith("window-back-3-ext-rear-first"))).toHaveLength(3);
  });

  it("has a single-storey extension behind it, as wide, with bifold doors across its rear wall, the full width less 2 m", () => {
    expect(get("rear-north").start.y - get("rear-south").start.y).toBe(houseDepth);
    expect(get("rear-south").height).toBe(2600);
    expect(get("rear-south").end.x).toBe(get("ext-west").start.x);
    expect(s.openings.find((o) => o.id === "door-back-3-rear")).toMatchObject({
      wallId: "wall-back-3-rear-west",
      width: houseDepth - 2000,
    });
  });
});

describe("house 4, from the owner's photo", () => {
  const s = parse(house4).storeys[0]!;
  const get = (id: string) => s.walls.find((w) => w.id === `wall-back-4-${id}`)!;
  const low = coreD + 2 * houseDepth;

  it("is like house 2 but split half and half and flat-roofed: a two-storey extension and a single-storey one, each half the plot's width", () => {
    const half = Math.round(houseDepth / 2);
    expect(get("ext-north").start.y - low).toBe(half);
    expect(get("side-west").end.y).toBe(low + half);
    expect(low + houseDepth - get("side-west").start.y).toBe(220);
    // No gable: the two-storey extension is flat-roofed too.
    expect(get("ext-west").profile).toBeUndefined();
  });

  it("has flat roofs over both extensions: slabs on their walls, not roofs", () => {
    expect(s.slabs.find((x) => x.id === "slab-back-4-ext-roof")!.elevationOffset).toBe(5150);
    expect(s.roofs?.map((r) => r.id)).not.toContain("roof-back-4-side");
    const roofSlab = s.slabs.find((x) => x.id === "slab-back-4-side-roof")!;
    expect(roofSlab.elevationOffset).toBe(get("side-north").height! + 150);
  });
});

describe("house 5, from the owner's photo", () => {
  const s = parse(house5).storeys[0]!;
  const get = (id: string) => s.walls.find((w) => w.id === `wall-back-5-${id}`)!;
  const low = coreD + 3 * houseDepth;

  it("is like house 2 but its two-storey extension is three quarters of the plot's width", () => {
    const threeQuarters = Math.round((houseDepth * 3) / 4);
    expect(get("ext-north").start.y - low).toBe(threeQuarters);
    expect(get("side-west").end.y).toBe(low + threeQuarters);
    // A window on the two-storey part's ground floor, not house 2's double doors.
    const ids = s.openings.map((o) => o.id);
    expect(ids).toContain("window-back-5-ext-rear-ground");
    expect(ids).not.toContain("door-back-5-ext-rear");
  });

  it("has higher walls and a higher ridge than house 2's extension, by 600 mm", () => {
    const two = parse(house2).storeys[0]!;
    const topOf = (st: typeof s, id: string) =>
      Math.max(...st.walls.find((w) => w.id === id)!.profile!.map((q) => q.up));
    expect(get("ext-south").height).toBe(5600);
    expect(topOf(s, "wall-back-5-ext-west") - topOf(two, "wall-back-2-ext-west")).toBeGreaterThan(600);
    // The main house is unchanged.
    expect(get("main-south").height).toBe(two.walls.find((w) => w.id === "wall-back-2-main-south")!.height);
  });
});

describe("the sheds of houses 3 to 5, from the owner", () => {
  const sheds = [3, 4, 5].map((n) => ({
    n,
    depth: n === 5 ? 5000 : 4000,
    s: parse([house3, house4, house5][n - 3]).storeys[0]!,
  }));

  it("lean against the back wall across the plot's whole width, 4 m deep (5 m for house 5), under a roof that rises to the wall", () => {
    for (const { n, s, depth } of sheds) {
      const front = s.walls.find((w) => w.id === `wall-back-${n}-shed-front`)!;
      const paving = s.slabs.find((x) => x.material === "paving")!.outline;
      const ys = paving.map((p) => p.y);
      expect(front.start.x).toBe(gardenOuterX + depth);
      // Across the plot, from the low-y fence's line to the high-y fence's body.
      expect(front.start.y).toBe(Math.min(...ys));
      expect(front.end.y).toBe(Math.max(...ys) - 50);
      const roof = s.roofs!.find((r) => r.id === `roof-back-${n}-shed`)!;
      const xs = roof.planes[0]!.outline.map((p) => p.x);
      expect(Math.min(...xs)).toBe(gardenOuterX);
      expect(Math.max(...xs)).toBe(front.start.x);
    }
  });

  it("have a roof whose top reaches the top of the back wall: 4.5 m above the garden, which is 600 mm below this floor", () => {
    for (const { n, s, depth } of sheds) {
      const plane = s.roofs!.find((r) => r.id === `roof-back-${n}-shed`)!.planes[0]!;
      const run = depth;
      const top = plane.eavesHeight + Math.tan((plane.pitch * Math.PI) / 180) * run + 100;
      // Garden level -1200, wall 4500 high, floor at -600: 3900 above the floor.
      expect(Math.round(top)).toBe(-1200 + 4500 + 600);
    }
  });

  it("are only for houses 3 to 5", () => {
    for (const src of [houseSource, house2])
      expect(parse(src).storeys[0]!.walls.some((w) => w.id.includes("shed"))).toBe(false);
  });
});

describe("patio doors on the single-storey extensions of houses 2, 4 and 5, from the owner", () => {
  for (const [n, src] of [
    [2, house2],
    [4, house4],
    [5, house5],
  ] as const) {
    it(`house ${n}'s are in the extension's rear wall, inside its corners`, () => {
      const s = parse(src).storeys[0]!;
      const side = s.walls.find((w) => w.id === `wall-back-${n}-side-west`)!;
      const door = s.openings.find((o) => o.id === `door-back-${n}-side-rear`) as {
        wallId: string;
        width: number;
        offsetAlongWall: number;
      };
      expect(door.wallId).toBe(side.id);
      const length = Math.abs(side.end.y - side.start.y);
      expect(door.width).toBe(Math.min(2400, Math.round(length - 700)));
      expect(door.offsetAlongWall).toBeGreaterThanOrEqual(350 - 1);
      expect(door.offsetAlongWall + door.width).toBeLessThanOrEqual(length - 350 + 1);
    });
  }

  it("are not on houses 1 and 3, which have no such extension", () => {
    for (const src of [houseSource, house3])
      expect(parse(src).storeys[0]!.openings.some((o) => o.id.includes("side-rear"))).toBe(false);
  });
});

describe("the roofs over the party walls", () => {
  /** The y range a house's main roof covers. */
  const mainRoofY = (src: unknown, n: number) => {
    const ys = parse(src)
      .storeys[0]!.roofs!.find((r) => r.id === `roof-back-${n}-main`)!
      .planes.flatMap((pl) => pl.outline.map((q) => q.y));
    return { low: Math.min(...ys), high: Math.max(...ys) };
  };
  const all = [houseSource, house2, house3, house4, house5];

  it("stand 5 mm in from each party wall, so neighbouring roofs show a thin line between them", () => {
    for (let n = 1; n < 5; n++) {
      const here = mainRoofY(all[n - 1], n);
      const next = mainRoofY(all[n], n + 1);
      // House n's party wall is on its high-y side; the next house's roof starts the same distance past it.
      expect(next.low - here.high).toBe(10);
    }
  });

  it("run to the end wall on the end house of the terrace, which has no neighbour that side", () => {
    const one = mainRoofY(houseSource, 1);
    const wallsY = parse(houseSource)
      .storeys[0]!.walls.filter((w) => w.id.startsWith("wall-back-1-main-"))
      .flatMap((w) => [w.start.y, w.end.y]);
    expect(one.low).toBe(Math.min(...wallsY));
    const five = mainRoofY(house5, 5);
    // House 5 is not the end of its terrace: it has a verge on both sides.
    expect(five.high - five.low).toBe(houseDepth - 10);
  });
});
