/**
 * The houses beside Elmstead (models/elmstead/context): what the owner said makes No 3 - Sutherlands differ from
 * No 2 - Sevenoaks, pinned so an edit to the shared builder cannot change it quietly. Everything else about both is
 * indicative and not tested here.
 */
import { describe, expect, it } from "vitest";
import sevenoaksSource from "../models/elmstead/context/02-Sevenoaks/index.js";
import sutherlandsSource from "../models/elmstead/context/03-Sutherlands/index.js";
import bayHouseSource from "../models/elmstead/context/05-BayHouse/index.js";
import no4Source from "../models/elmstead/context/04/index.js";
import elmsteadSource from "../models/elmstead/index.js";
import { houseDepth, terraceHouse } from "../models/elmstead/context/picton-road-terrace.js";
import { BuildingModelSchema, type BuildingModel, type Storey } from "../src/shared/schema/schema.js";

const parse = (source: unknown): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const sevenoaks = parse(sevenoaksSource);
const sutherlands = parse(sutherlandsSource);
const no4 = parse(no4Source);
const bayHouse = parse(bayHouseSource);
const elmstead = parse(elmsteadSource);

const storey = (m: BuildingModel, suffix: string): Storey => m.storeys.find((s) => s.id.endsWith(suffix))!;
const wallIds = (m: BuildingModel) => m.storeys.flatMap((s) => s.walls.map((w) => w.id));
/** An opening that sits on a wall: a door or a window, not a roof window or a dormer. */
const onWall = <T extends object>(o: T): o is Extract<T, { offsetAlongWall: number }> => "offsetAlongWall" in o;
const wall = (m: BuildingModel, id: string) => m.storeys.flatMap((s) => s.walls).find((w) => w.id === id)!;

describe("Elmstead's houses", () => {
  it("places No 3 one frontage past No 2, which stands on Elmstead's party wall", () => {
    const refs = Object.fromEntries((elmstead.context ?? []).map((c) => [c.model, c]));
    expect(refs["02-Sevenoaks"]).toMatchObject({ name: "No 2 - Sevenoaks", at: { x: 0, y: 8425 }, rotation: 0 });
    expect(refs["03-Sutherlands"]).toMatchObject({ name: "No 3 - Sutherlands", at: { x: 0, y: 8425 + houseDepth } });
    expect(refs["04"]).toMatchObject({ name: "No 4", at: { x: 0, y: 8425 + 2 * houseDepth } });
    expect(refs["05-BayHouse"]).toMatchObject({ name: "No 5 - Bay House", at: { x: 0, y: 8425 + 3 * houseDepth } });
  });

  it("names every element for its house, so no two share an id", () => {
    const ids = (m: BuildingModel) =>
      m.storeys.flatMap((s) => [...s.walls, ...s.openings, ...s.slabs].map((e) => e.id));
    expect(ids(sutherlands).every((id) => id.includes("sutherlands"))).toBe(true);
    expect(ids(sevenoaks).every((id) => id.includes("sevenoaks"))).toBe(true);
    expect(new Set(ids(sutherlands)).size).toBe(ids(sutherlands).length);
  });
});

describe("No 3 - Sutherlands has no basement extension, only a patio", () => {
  const basement = storey(sutherlands, "basement");

  it("has none of Sevenoaks' extension, lantern, bifold or garden steps", () => {
    expect(wallIds(sutherlands).filter((id) => /extension|steps/.test(id))).toEqual([]);
    expect(basement.slabs.map((s) => s.id).filter((id) => /extension|lantern/.test(id))).toEqual([]);
    expect(basement.openings.map((o) => o.id).filter((id) => /bifold|lantern/.test(id))).toEqual([]);
    expect((basement.stairs ?? []).map((st) => st.id).filter((id) => /patio-garden/.test(id))).toEqual([]);
    expect(basement.roofs ?? []).toEqual([]);
    // Sevenoaks has all of them, so the test is not vacuous.
    expect(wallIds(sevenoaks).some((id) => /extension/.test(id))).toBe(true);
  });

  it("has a patio 2 m deep from the rear wall's outer face, against Sevenoaks' 3.5 m past its extension", () => {
    const depth = (m: BuildingModel, house: string) => {
      const south = wall(m, `wall-${house}-patio-south`);
      return Math.abs(south.end.x - south.start.x);
    };
    expect(depth(sutherlands, "sutherlands")).toBe(2000);
    expect(depth(sevenoaks, "sevenoaks")).toBe(3500);
    expect(wall(sutherlands, "wall-sutherlands-patio-south").start.x).toBe(
      wall(sutherlands, "wall-sutherlands-basement-east").start.x,
    );
  });

  it("has a door and a window in the rear basement wall, in line with the two windows above", () => {
    const rear = wall(sutherlands, "wall-sutherlands-basement-east");
    /** Plan y of an opening's centre. */
    const centre = (o: { offsetAlongWall: number; width: number }) => rear.start.y + o.offsetAlongWall + o.width / 2;
    const below = basement.openings.filter(onWall);
    const kinds = Object.fromEntries(below.map((o) => [o.id, o]));
    const door = kinds["door-sutherlands-rear-basement"]!;
    const window = kinds["window-sutherlands-rear-basement"]!;
    expect(door.kind).toBe("door");
    expect(window.kind).toBe("window");
    const above = storey(sutherlands, "first")
      .openings.filter(onWall)
      .filter((o) => o.id.startsWith("window-sutherlands-rear-first"));
    const firstRear = wall(sutherlands, "wall-sutherlands-first-east");
    const aboveCentres = above.map((o) => firstRear.start.y + o.offsetAlongWall + o.width / 2).sort((a, b) => a - b);
    expect(aboveCentres).toHaveLength(2);
    expect([centre(door), centre(window)].sort((a, b) => a - b)).toEqual(aboveCentres.map((c) => Math.round(c)));
    // The window is the one nearer Sevenoaks (the low-y side), the door the one nearer No 4.
    expect(centre(window)).toBeLessThan(centre(door));
  });

  it("is where Sevenoaks has no such door or window, which it does not need on its extension", () => {
    const sevenoaksBasement = storey(sevenoaks, "basement");
    expect(sevenoaksBasement.openings.map((o) => o.id).some((id) => /rear-basement/.test(id))).toBe(false);
  });
});

describe("No 3 - Sutherlands's garden shed", () => {
  const garden = storey(sutherlands, "garden");
  const shed = garden.walls.filter((w) => w.id.includes("garden-shed"));
  const rearBoundary = wall(sutherlands, "wall-sutherlands-garden-rear-boundary");

  it("is 3.5 m along the garden by 2.5 m across, with its short side towards the rear wall", () => {
    const xs = shed.flatMap((w) => [w.start.x, w.end.x]);
    const ys = shed.flatMap((w) => [w.start.y, w.end.y]);
    expect(Math.max(...xs) - Math.min(...xs)).toBe(3500); // the walls' lines are on their outer faces
    expect(Math.max(...ys) - Math.min(...ys)).toBe(2500);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(Math.max(...ys) - Math.min(...ys));
  });

  it("stands 2 m from the rear boundary wall's inner face", () => {
    const inner = rearBoundary.start.x - rearBoundary.thickness;
    const back = Math.max(...shed.flatMap((w) => [w.start.x, w.end.x]));
    expect(inner - back).toBe(2000 - 0); // the back wall's line is its outer face
  });

  it("is moved 1 m from the middle of the garden towards Sevenoaks, the low-y side", () => {
    const ys = shed.flatMap((w) => [w.start.y, w.end.y]);
    const middle = (Math.min(...ys) + Math.max(...ys)) / 2;
    expect(middle).toBeCloseTo(houseDepth / 2 - 1000, -1);
  });

  it("has a gable roof: two planes with the ridge along the shed, and gable ends on the short walls", () => {
    const roof = garden.roofs!.find((r) => r.id === "roof-sutherlands-garden-shed")!;
    expect(roof.planes).toHaveLength(2);
    expect(roof.planes.every((p) => p.pitch > 0)).toBe(true);
    const gables = shed.filter((w) => (w.profile?.length ?? 0) === 3);
    expect(gables.map((w) => w.id).sort()).toEqual([
      "wall-sutherlands-garden-shed-back",
      "wall-sutherlands-garden-shed-front",
    ]);
  });

  it("is not Sevenoaks's, which has no shed", () => {
    expect(storey(sevenoaks, "garden").walls.some((w) => w.id.includes("shed"))).toBe(false);
  });
});

describe("the dormers", () => {
  const dormers = (m: BuildingModel) => storey(m, "attic").dormers ?? [];

  it("are gabled on No 3, as Elmstead's, one in each slope with a 2 m window", () => {
    const d = dormers(sutherlands);
    expect(d).toHaveLength(2);
    expect(d.map((x) => x.roof.kind)).toEqual(["gabled", "gabled"]);
    expect(d.every((x) => x.window?.width === 2000)).toBe(true);
    expect(wallIds(sutherlands).some((id) => id.includes("dormer-divider"))).toBe(false);
  });

  it("stay flat-roofed boxes on Sevenoaks, 6 m wide with a divider wall each", () => {
    const d = dormers(sevenoaks);
    expect(d.map((x) => x.roof.kind)).toEqual(["shed", "shed"]);
    expect(d.every((x) => x.width === 6000)).toBe(true);
    expect(wallIds(sevenoaks).filter((id) => id.includes("dormer-divider"))).toHaveLength(2);
  });
});

describe("No 4 is Sutherlands with a rear extension like Elmstead's", () => {
  const basement = storey(no4, "basement");
  const street = storey(no4, "street");
  const part = (id: string) => wall(no4, `wall-no4-split-extension-${id}`);

  it("has an extension of Elmstead's split-level kind, 2.5 m deep and 3.5 m wide, on the party wall with the next house, not Elmstead's 1.4 by 2.5 m", () => {
    const rear = part("rear");
    const right = part("right");
    expect(rear.start.x).toBe(9025 + 2500);
    expect(Math.abs(rear.start.x - right.start.x)).toBe(2500);
    // Its party side is the house's, at y = the frontage; its other side is 3.5 m along.
    expect(part("party").start.y).toBe(houseDepth);
    expect(houseDepth - right.start.y).toBe(3500);
    expect(rear.thickness).toBe(175);
    expect(part("party").thickness).toBe(350);
  });

  it("stands from the basement floor to a roof that continues the main rear slope, tapering down to its rear eaves", () => {
    for (const id of ["party", "rear", "right"])
      expect(basement.walls.some((w) => w.id === `wall-no4-split-extension-${id}-basement`)).toBe(true);
    const profile = part("party").profile!;
    expect(profile).toHaveLength(2);
    expect(profile[0]!.up).toBeLessThan(profile[1]!.up); // lower at the rear, up to the main rear wall
    const roof = street.roofs!.find((r) => r.id === "roof-no4-split-extension")!;
    expect(roof.planes).toHaveLength(1);
    const main = storey(no4, "attic")
      .roofs!.flatMap((r) => r.planes)
      .find((p) => p.id === "roof-no4-rear")!;
    expect(roof.planes[0]!.pitch).toBeCloseTo(main.pitch, 3);
  });

  it("has a door in its rear wall, where Elmstead has a window, and the main half landing's window above it, both centred", () => {
    const rear = street.openings.filter(onWall).filter((o) => o.id.includes("split-extension"));
    const door = rear.find((o) => o.kind === "door")!;
    const landing = rear.find((o) => o.kind === "window")!;
    expect(rear).toHaveLength(2);
    expect(door.width).toBe(1000);
    const w = part("rear");
    const middle = (o: { offsetAlongWall: number; width: number }) => w.start.y + o.offsetAlongWall + o.width / 2;
    expect(middle(door)).toBe(middle(landing));
    // The wall's inside runs from the right wall's inner face to the party wall's: the middle is within a millimetre of its centre.
    expect(Math.abs(middle(door) - (houseDepth - 3500 + 175 + houseDepth - 350) / 2)).toBeLessThanOrEqual(1);
    expect((landing as { sillHeight: number }).sillHeight).toBeGreaterThan(2100);
  });

  it("has Sutherlands's shed turned 90 degrees: its long side across the garden facing the rear wall, ridge across too", () => {
    const garden = storey(no4, "garden");
    const shed = garden.walls.filter((w) => w.id.includes("garden-shed"));
    const xs = shed.flatMap((w) => [w.start.x, w.end.x]);
    const ys = shed.flatMap((w) => [w.start.y, w.end.y]);
    expect(Math.max(...xs) - Math.min(...xs)).toBe(2500); // along the garden: the short side
    expect(Math.max(...ys) - Math.min(...ys)).toBe(3500); // across it: the long side
    const rear = wall(no4, "wall-no4-garden-rear-boundary");
    expect(rear.start.x - rear.thickness - Math.max(...xs)).toBe(2000); // the clearance is as it was
    // The middle is still 1 m towards the previous house, to the millimetre.
    expect(Math.abs((Math.min(...ys) + Math.max(...ys)) / 2 - (houseDepth / 2 - 1000))).toBeLessThanOrEqual(1);
    // The gables are on the short walls, which now run along x.
    expect(
      shed
        .filter((w) => (w.profile?.length ?? 0) === 3)
        .map((w) => w.id)
        .sort(),
    ).toEqual(["wall-no4-garden-shed-north", "wall-no4-garden-shed-south"]);
    expect(garden.roofs!.find((r) => r.id === "roof-no4-garden-shed")!.planes).toHaveLength(2);
  });

  it("has none of Sevenoaks's basement extension, and leaves out the rear windows it stands in front of", () => {
    expect(wallIds(no4).filter((id) => /-extension-(south|north|east)/.test(id))).toEqual([]);
    const rearWindows = (m: BuildingModel, level: string) =>
      storey(m, level).openings.filter((o) => /window-.*-rear-(ground|first)-/.test(o.id)).length;
    expect(rearWindows(sutherlands, "ground")).toBe(2);
    expect(rearWindows(no4, "ground")).toBe(1);
    expect(rearWindows(no4, "first")).toBe(1);
    expect(basement.openings.some((o) => o.id === "window-no4-rear-basement")).toBe(false);
    expect(basement.openings.some((o) => o.id === "door-no4-rear-basement")).toBe(true);
  });

  it("has a smaller patio, only beside the extension, so the garden's level joins the extension's rear face", () => {
    const rearX = part("rear").start.x;
    const south = wall(no4, "wall-no4-patio-south");
    expect(south.start.x).toBe(9025);
    expect(south.end.x).toBe(rearX);
    expect(wallIds(no4).some((id) => id === "wall-no4-patio-north")).toBe(false);
    const garden = storey(no4, "garden").slabs.find((s) => s.id === "slab-no4-garden")!;
    expect(Math.min(...garden.outline.map((p) => p.x))).toBe(rearX);
    expect(Math.max(...garden.outline.map((p) => p.y))).toBe(houseDepth);
    expect(storey(no4, "garden").walls.filter((w) => w.id.includes("garden-shed"))).toHaveLength(4);
    expect(storey(no4, "attic").dormers?.map((d) => d.roof.kind)).toEqual(["gabled", "gabled"]);
    expect(wallIds(no4).every((id) => id.includes("no4"))).toBe(true);
  });
});

describe("a feature that does not fit the rest of the house is refused", () => {
  const base = { slug: "x", name: "X", dormers: { kind: "gable" as const }, garden: { shed: null } };
  const split = { kind: "split" as const, roof: "sloped" as const, depth: 2500, width: 3500 };
  const build = (o: object) => () => terraceHouse({ ...base, extension: split, ...o });

  it("builds with a width that covers the second rear window and not the first", () => {
    expect(build({})).not.toThrow();
    expect(build({ extension: { ...split, width: 3100 } })).not.toThrow();
  });
  it("refuses one so narrow that it leaves the second window half covered, or so wide that it covers the first", () => {
    expect(build({ extension: { ...split, width: 2500 } })).toThrow(/second rear window/);
    expect(build({ extension: { ...split, width: 5500 } })).toThrow(/first/);
  });
  it("sets the patio itself beside a split extension, and needs a depth without one", () => {
    expect(build({ garden: { shed: null, patioDepth: 2500 } })).toThrow(/patioDepth/);
    expect(build({ extension: undefined })).toThrow(/patioDepth/);
    expect(build({ extension: undefined, garden: { shed: null, patioDepth: 0 } })).not.toThrow();
  });
  it("refuses the rear basement door and window with a basement extension, which covers the patio", () => {
    expect(
      build({ extension: { kind: "basement" }, garden: { shed: null, patioDepth: 3500 }, basementRear: {} }),
    ).toThrow(/basement extension/);
  });
  it("refuses a negative patio, and the door at the high-y end beside a split extension", () => {
    expect(build({ extension: undefined, garden: { shed: null, patioDepth: -500 } })).toThrow(/patioDepth/);
    expect(build({ basementRear: { doorAtHighY: true } })).toThrow(/doorAtHighY/);
  });
  it("refuses a flush rear box dormer without a flat extension to stand above", () => {
    expect(build({ dormers: { kind: "box", rearFlush: true } })).toThrow(/flat split extension/);
  });
});

const ids = (m: BuildingModel) => m.storeys.flatMap((s) => [...s.walls, ...s.openings, ...s.slabs].map((e) => e.id));

describe("No 4's rear dormer", () => {
  const dormerOf = (m: BuildingModel, id: string) => storey(m, "attic").dormers!.find((d) => d.id === id)!;
  it("has a window half as wide as Sutherlands's, 300 mm nearer No 3, and a front dormer as it was", () => {
    const rear = dormerOf(no4, "dormer-no4-rear");
    const was = dormerOf(sutherlands, "dormer-sutherlands-rear");
    expect(rear.window.width).toBe(was.window.width / 2);
    expect(rear.width).toBe(was.width - was.window.width / 2);
    // 300 mm nearer No 3 (the low-y side) than Sutherlands's, which stands on the bay's centre line.
    expect(was.offsetAlongEaves + was.width / 2 - (rear.offsetAlongEaves + rear.width / 2)).toBeCloseTo(300, 0);
    expect(dormerOf(no4, "dormer-no4-front").window.width).toBe(
      dormerOf(sutherlands, "dormer-sutherlands-front").window.width,
    );
  });
});

describe("the roof windows of Nos 3 and 4", () => {
  const windows = (m: BuildingModel) => storey(m, "attic").openings.filter((o) => o.kind === "roofWindow");
  it("has one Velux on No 3's rear slope too, beside its dormer towards No 4", () => {
    const [w] = windows(sutherlands);
    expect(windows(sutherlands)).toHaveLength(1);
    expect(w!.roofPlaneId).toBe("roof-sutherlands-rear");
    const dormer = storey(sutherlands, "attic").dormers!.find((d) => d.id === "dormer-sutherlands-rear")!;
    expect(w!.offsetAlongEaves).toBeGreaterThan(dormer.offsetAlongEaves + dormer.width);
    expect(w!.offsetAlongEaves + w!.width).toBeLessThan(houseDepth - 350);
  });

  it("is one Velux on No 4's rear slope, between the rear dormer and the high-y party wall, and Bay House has none", () => {
    const [w] = windows(no4);
    expect(windows(no4)).toHaveLength(1);
    expect(w!.roofPlaneId).toBe("roof-no4-rear");
    const dormer = storey(no4, "attic").dormers!.find((d) => d.id === "dormer-no4-rear")!;
    expect(w!.offsetAlongEaves).toBeGreaterThan(dormer.offsetAlongEaves + dormer.width);
    expect(w!.offsetAlongEaves + w!.width).toBeLessThan(houseDepth - 350);
    // Nearer No 5 than the middle of the gap between the dormer and the party wall's inner face.
    const gapMiddle = (dormer.offsetAlongEaves + dormer.width + houseDepth - 350) / 2;
    expect(w!.offsetAlongEaves + w!.width / 2).toBeGreaterThan(gapMiddle + 250);
    expect(windows(bayHouse)).toHaveLength(0);
  });
});

describe("the rear garden wall", () => {
  const height = (m: BuildingModel, slug: string) => wall(m, `wall-${slug}-garden-rear-boundary`).height;
  it("is 4.5 m high on Nos 3, 4 and 5, and still 3.5 m on Sevenoaks", () => {
    expect(height(sutherlands, "sutherlands")).toBe(4500);
    expect(height(no4, "no4")).toBe(4500);
    expect(height(bayHouse, "bay-house")).toBe(4500);
    expect(height(sevenoaks, "sevenoaks")).toBe(3500);
  });
});

describe("No 5 - Bay House is No 4 with box dormers and a flat 3.5 x 6 m extension", () => {
  it("has Sevenoaks's box dormers, not No 4's gabled ones", () => {
    const kinds = (m: BuildingModel) => storey(m, "attic").dormers?.map((d) => d.roof.kind);
    expect(kinds(bayHouse)).toEqual(kinds(sevenoaks));
    expect(kinds(bayHouse)).not.toEqual(kinds(no4));
  });

  it("has a flat-roofed extension 3.5 m wide and 6 m deep, with straight walls up to a roof slab", () => {
    const street = storey(bayHouse, "street");
    const party = wall(bayHouse, "wall-bay-house-split-extension-party");
    const right = wall(bayHouse, "wall-bay-house-split-extension-right");
    const rear = wall(bayHouse, "wall-bay-house-split-extension-rear");
    expect(party.start.x).toBe(9025 + 6000);
    expect(right.start.y).toBe(houseDepth - 3500);
    expect(party.profile).toBeUndefined();
    expect(right.profile).toBeUndefined();
    expect(new Set([party.height, right.height, rear.height]).size).toBe(1);
    expect(street.roofs ?? []).toEqual([]);
    const roof = street.slabs.find((s) => s.id === "slab-bay-house-split-extension-roof")!;
    expect(roof.elevationOffset).toBe(party.height! + 150);
    expect(street.openings.map((o) => o.id)).toEqual(
      expect.arrayContaining(["door-bay-house-split-extension-rear", "window-bay-house-split-extension-landing"]),
    );
  });

  it("has an extra window on the extension's rear wall, above the landing window and centred with it", () => {
    const street = storey(bayHouse, "street");
    const rear = wall(bayHouse, "wall-bay-house-split-extension-rear");
    const upper = street.openings.find((o) => o.id === "window-bay-house-split-extension-upper")!;
    const landing = street.openings.find((o) => o.id === "window-bay-house-split-extension-landing")!;
    expect(onWall(upper) && onWall(landing)).toBe(true);
    if (!onWall(upper) || !onWall(landing)) return;
    expect(upper.offsetAlongWall).toBe(landing.offsetAlongWall);
    expect(upper.sillHeight).toBeGreaterThan(landing.sillHeight + landing.height);
    expect(upper.sillHeight + upper.height).toBeLessThan(rear.height!);
    // No 4's extension has none.
    expect(storey(no4, "street").openings.some((o) => o.id.includes("split-extension-upper"))).toBe(false);
  });

  it("has two small side windows in the extension's side wall facing No 4, and No 4's has none", () => {
    const side = (m: BuildingModel) =>
      storey(m, "street").openings.filter((o) => o.id.includes("split-extension-side"));
    const windows = side(bayHouse);
    expect(windows).toHaveLength(2);
    for (const w of windows) {
      expect(onWall(w) && w.wallId).toBe("wall-bay-house-split-extension-right");
      expect(onWall(w) && w.width).toBeLessThan(600);
    }
    expect(side(no4)).toHaveLength(0);
  });

  it("has a rear box dormer that starts at the rear of the house, with a smaller window clear of the extension's roof", () => {
    const attic = storey(bayHouse, "attic");
    const rear = attic.dormers!.find((d) => d.id === "dormer-bay-house-rear")!;
    const front = attic.dormers!.find((d) => d.id === "dormer-bay-house-front")!;
    const sevenoaksRear = storey(sevenoaks, "attic").dormers!.find((d) => d.id === "dormer-sevenoaks-rear")!;
    expect(rear.offsetUpSlope).toBeLessThan(200);
    expect(sevenoaksRear.offsetUpSlope).toBe(800);
    expect(front.offsetUpSlope).toBe(800);
    expect(rear.window.width).toBeLessThan(sevenoaksRear.window.width);
    expect(rear.window.width).toBeGreaterThan(3000);
    expect(rear.window.height).toBeLessThan(sevenoaksRear.window.height / 1.5);
  });

  it("tops out 200 mm above where a dormer set back 800 mm would start: above the main eaves, below the dormer's roof", () => {
    const top = wall(bayHouse, "wall-bay-house-split-extension-party").height! + 150;
    // Street storey is at -600 and the attic floor at 6000, so the rear eaves (200 above it) are 6800 above the street floor.
    expect(top).toBeGreaterThan(6800 + 800);
    expect(top).toBeLessThan(6800 + 1300);
  });

  it("names every element for its house, so none shares an id with another", () => {
    expect(ids(bayHouse).every((id) => id.includes("bay-house"))).toBe(true);
    expect(new Set(ids(bayHouse)).size).toBe(ids(bayHouse).length);
  });
});

describe("Bay House's garden wall with No 6", () => {
  it("is the same height and thickness as the rear boundary wall, where the other houses have a thin 1.8 m fence", () => {
    const rear = wall(bayHouse, "wall-bay-house-garden-rear-boundary");
    const side = wall(bayHouse, "wall-bay-house-garden-fence-south");
    expect(side.height).toBe(rear.height);
    expect(side.thickness).toBe(rear.thickness);
    expect(rear.height).toBe(4500);
    const fence = wall(no4, "wall-no4-garden-fence-south");
    expect(fence).toMatchObject({ height: 1800, thickness: 50 });
  });
});

describe("the gap between neighbouring houses", () => {
  const partyYs = (m: BuildingModel) => {
    const ys = m.storeys.flatMap((s) =>
      s.walls.filter((w) => /-(ground|first|basement)-/.test(w.id)).flatMap((w) => [w.start.y, w.end.y]),
    );
    return { low: Math.min(...ys), high: Math.max(...ys) };
  };

  it("stands each house's walls and roof 5 mm in from its party walls, so neighbours show a 10 mm line", () => {
    for (const m of [sevenoaks, sutherlands, no4, bayHouse]) {
      const { low, high } = partyYs(m);
      expect(low).toBe(5);
      expect(high).toBe(houseDepth - 5);
      const roofYs = m.storeys
        .flatMap((s) => s.roofs ?? [])
        .filter((r) => /^roof-[a-z0-9-]+$/.test(r.id) && r.name === "Main roof")
        .flatMap((r) => r.planes.flatMap((pl) => pl.outline.map((q) => q.y)));
      expect(Math.min(...roofYs)).toBeGreaterThanOrEqual(5);
      expect(Math.max(...roofYs)).toBeLessThanOrEqual(houseDepth - 5);
    }
  });
});

describe("the placeholder No 6", () => {
  it("has a plain lawn behind it as far as the other gardens go, so No 5's garden carries on into the fade-out", async () => {
    const { default: placeholderSource } = await import("../models/elmstead/context/06-next-house/index.js");
    const placeholder = parse(placeholderSource);
    const lawn = placeholder.storeys.flatMap((s) => s.slabs).find((sl) => sl.id === "slab-no6-garden")!;
    expect(lawn.material).toBe("grass");
    const xs = lawn.outline.map((q) => q.x);
    const ys = lawn.outline.map((q) => q.y);
    // From the rear wall (the house is 9025 deep) to Elmstead's garden's outer edge, across the house's frontage.
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([9025, 28200]);
    expect([Math.min(...ys), Math.max(...ys)]).toEqual([0, houseDepth]);
    // No wall or fence: only the lawn.
    expect(placeholder.storeys.find((s) => s.id === "storey-no6-garden")!.walls).toEqual([]);
  });
});
