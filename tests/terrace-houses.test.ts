/**
 * The houses beside Elmstead (models/elmstead/context): what the owner said makes No 3 - Sutherlands differ from
 * No 2 - Sevenoaks, pinned so an edit to the shared builder cannot change it quietly. Everything else about both is
 * indicative and not tested here.
 */
import { describe, expect, it } from "vitest";
import sevenoaksSource from "../models/elmstead/context/sevenoaks/index.js";
import sutherlandsSource from "../models/elmstead/context/sutherlands/index.js";
import no4Source from "../models/elmstead/context/no4/index.js";
import elmsteadSource from "../models/elmstead/index.js";
import { houseDepth } from "../models/elmstead/context/house.js";
import { BuildingModelSchema, type BuildingModel, type Storey } from "../src/shared/schema/schema.js";

const parse = (source: unknown): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const sevenoaks = parse(sevenoaksSource);
const sutherlands = parse(sutherlandsSource);
const no4 = parse(no4Source);
const elmstead = parse(elmsteadSource);

const storey = (m: BuildingModel, suffix: string): Storey => m.storeys.find((s) => s.id.endsWith(suffix))!;
const wallIds = (m: BuildingModel) => m.storeys.flatMap((s) => s.walls.map((w) => w.id));
/** An opening that sits on a wall: a door or a window, not a roof window or a dormer. */
const onWall = <T extends object>(o: T): o is Extract<T, { offsetAlongWall: number }> => "offsetAlongWall" in o;
const wall = (m: BuildingModel, id: string) => m.storeys.flatMap((s) => s.walls).find((w) => w.id === id)!;

describe("Elmstead's houses", () => {
  it("places No 3 one frontage past No 2, which stands on Elmstead's party wall", () => {
    const refs = Object.fromEntries((elmstead.context ?? []).map((c) => [c.model, c]));
    expect(refs.sevenoaks).toMatchObject({ name: "No 2 - Sevenoaks", at: { x: 0, y: 8425 }, rotation: 0 });
    expect(refs.sutherlands).toMatchObject({ name: "No 3 - Sutherlands", at: { x: 0, y: 8425 + houseDepth } });
    expect(refs.no4).toMatchObject({ name: "No 4", at: { x: 0, y: 8425 + 2 * houseDepth } });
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
  const south = (m: BuildingModel, house: string, part: string) => wall(m, `wall-${house}-${part}-south`);

  it("has Sevenoaks's 3.5 m extension with its lantern and bifold glazing, which Sutherlands lacks", () => {
    const e = south(no4, "no4", "extension");
    expect(Math.abs(e.end.x - e.start.x)).toBe(3500);
    expect(basement.openings.some((o) => o.id === "window-no4-extension-bifold")).toBe(true);
    expect(basement.slabs.some((s) => /lantern/.test(s.id))).toBe(true);
    expect(wallIds(sutherlands).some((id) => /extension/.test(id))).toBe(false);
  });

  it("keeps Sutherlands's 2 m patio, now past the extension, and has no basement door or window in the rear wall", () => {
    const p = south(no4, "no4", "patio");
    expect(Math.abs(p.end.x - p.start.x)).toBe(2000);
    expect(p.start.x).toBe(south(no4, "no4", "extension").end.x);
    expect(basement.openings.some((o) => /rear-basement/.test(o.id))).toBe(false);
  });

  it("keeps Sutherlands's shed and gabled dormers", () => {
    const shed = storey(no4, "garden").walls.filter((w) => w.id.includes("garden-shed"));
    expect(shed).toHaveLength(4);
    expect(storey(no4, "attic").dormers?.map((d) => d.roof.kind)).toEqual(["gabled", "gabled"]);
    expect(wallIds(no4).every((id) => id.includes("no4"))).toBe(true);
  });
});
