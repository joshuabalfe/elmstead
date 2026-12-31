/**
 * Schema-issue attribution, component checks plus id, zero-length wall, opening host/fit/overlap
 * and outline rules.
 */
import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import everyKind from "./fixtures/every-kind.js";
import canopyFixture from "./fixtures/canopy.js";
import surroundFixture from "./fixtures/surround.js";
import { z } from "zod";
import { checkComponents } from "../src/backend/checks/components.js";
import { schemaIssue } from "../src/backend/checks/issue.js";
import {
  CHECKS_BY_COLLECTION,
  checkCanopies,
  checkChimneys,
  checkSurrounds,
  checkDormers,
  checkFurnishings,
  checkContextGroups,
  checkStreets,
  checkIds,
  checkModel,
  checkOpenings,
  checkOutlines,
  checkRailings,
  checkRecesses,
  checkRoofWindows,
  checkRoofs,
  checkWalls,
  MODEL_CHECKS,
} from "../src/backend/checks/model.js";
import { wallHeight, wallLength } from "../src/shared/geometry/wall.js";
import {
  deg,
  dormer as makeDormer,
  m as metres,
  mm,
  pt,
  roof as makeRoof,
  roofPlane,
  roofWindow,
  street,
  wall as makeWall,
  window as makeWindow,
  type Dormer,
  type Recess,
  type Reveal,
} from "../src/backend/model/index.js";
import { BuildingModelSchema, type BuildingModel } from "../src/shared/schema/schema.js";
import { isWallOpening } from "../src/shared/schema/openings.js";

const model = (source: unknown = cottage): BuildingModel =>
  BuildingModelSchema.parse(JSON.parse(JSON.stringify(source)));
const opening = (m: BuildingModel, id: string) =>
  m.storeys[0]!.openings.filter(isWallOpening).find((o) => o.id === id)!;
const wall = (m: BuildingModel, id: string) => m.storeys[0]!.walls.find((w) => w.id === id)!;

describe("checkRoofWindows", () => {
  /** A 45° plane, 200 mm thick, rising to +y from eaves along x: 3000 mm deep in plan, about 4243 on the slope. */
  const slope = roofPlane(
    "roof-plane-slope",
    [pt(mm(0), mm(0)), pt(mm(4000), mm(0)), pt(mm(4000), mm(3000)), pt(mm(0), mm(3000))],
    {
      eaves: { start: pt(mm(0), mm(0)), end: pt(mm(4000), mm(0)) },
      eavesHeight: mm(2400),
      pitch: deg(45),
      thickness: mm(200),
    },
  );
  /** A flat L-shaped plane: its top surface is its underside, and its notch is concave. */
  const ell = roofPlane(
    "roof-plane-ell",
    [
      pt(mm(0), mm(0)),
      pt(mm(4000), mm(0)),
      pt(mm(4000), mm(2000)),
      pt(mm(2000), mm(2000)),
      pt(mm(2000), mm(4000)),
      pt(mm(0), mm(4000)),
    ],
    {
      eaves: { start: pt(mm(0), mm(0)), end: pt(mm(4000), mm(0)) },
      eavesHeight: mm(2700),
      pitch: deg(0),
      thickness: mm(200),
    },
  );
  const size = { width: mm(780), height: mm(980) };
  const at = (alongEaves: number, upSlope: number) => ({ alongEaves: mm(alongEaves), upSlope: mm(upSlope) });
  const withWindows = (...windows: ReturnType<typeof roofWindow>[]) => {
    const m = model();
    m.storeys[0]!.roofs = [makeRoof("roof-a", [slope]), makeRoof("roof-b", [ell])];
    m.storeys[0]!.openings.push(...windows);
    return m;
  };

  it("accepts a roof window well inside its plane", () => {
    expect(checkRoofWindows(withWindows(roofWindow("roof-window-a", slope, at(500, 500), undefined, size)))).toEqual(
      [],
    );
  });

  it("reports a roof plane that is not on the window's storey, or a roof's own id", () => {
    const m = withWindows();
    const upper = {
      ...m.storeys[0]!,
      id: "storey-upper",
      roofs: [],
      openings: [] as (typeof m.storeys)[0]["openings"],
    };
    upper.openings.push(roofWindow("roof-window-up", slope, at(500, 500), undefined, size));
    m.storeys.push(upper);
    m.storeys[0]!.openings.push({
      ...roofWindow("roof-window-roof", slope, at(500, 500), undefined, size),
      roofPlaneId: "roof-a",
    });
    expect(checkRoofWindows(m)).toEqual([
      { level: "ERROR", id: "roof-window-roof", message: "roofPlaneId roof-a is not a roof plane on this storey" },
      {
        level: "ERROR",
        id: "roof-window-up",
        message: "roofPlaneId roof-plane-slope is not a roof plane on this storey",
      },
    ]);
  });

  it("reports a window past the ridge, at the underside and the top surface", () => {
    // 3500 + 980 = 4480 up the slope: 237 mm past the underside's 4243, 37 past the top's 4443.
    expect(checkRoofWindows(withWindows(roofWindow("roof-window-a", slope, at(500, 3500), undefined, size)))).toEqual([
      { level: "ERROR", id: "roof-window-a", message: "leaves its plane's underside by 237 mm" },
      { level: "ERROR", id: "roof-window-a", message: "leaves its plane's top surface by 37 mm" },
    ]);
  });

  it("reports a window that leaves only the top surface, near the downhill edge", () => {
    // The top surface starts 200 × tan 45° = 200 mm up the slope from the underside's edge.
    expect(checkRoofWindows(withWindows(roofWindow("roof-window-a", slope, at(500, 20), undefined, size)))).toEqual([
      { level: "ERROR", id: "roof-window-a", message: "leaves its plane's top surface by 180 mm" },
    ]);
  });

  it("follows a concave outline: inside its arm, past its notch", () => {
    expect(checkRoofWindows(withWindows(roofWindow("roof-window-arm", ell, at(1000, 2500), undefined, size)))).toEqual(
      [],
    );
    expect(checkRoofWindows(withWindows(roofWindow("roof-window-out", ell, at(1500, 2500), undefined, size)))).toEqual([
      { level: "ERROR", id: "roof-window-out", message: "leaves its plane's underside by 280 mm" },
      { level: "ERROR", id: "roof-window-out", message: "leaves its plane's top surface by 280 mm" },
    ]);
    // Over the notch's corner: every corner but one is inside, and the notch vertex is 500 mm in.
    const big = { width: mm(1000), height: mm(1000) };
    expect(checkRoofWindows(withWindows(roofWindow("roof-window-notch", ell, at(1500, 1500), undefined, big)))).toEqual(
      [
        { level: "ERROR", id: "roof-window-notch", message: "leaves its plane's underside by 500 mm" },
        { level: "ERROR", id: "roof-window-notch", message: "leaves its plane's top surface by 500 mm" },
      ],
    );
  });

  it("allows windows that touch side by side and reports two that overlap", () => {
    const a = roofWindow("roof-window-a", slope, at(0 + 500, 500), undefined, size);
    expect(
      checkRoofWindows(withWindows(a, roofWindow("roof-window-b", slope, at(780 + 500, 500), undefined, size))),
    ).toEqual([]);
    expect(
      checkRoofWindows(withWindows(a, roofWindow("roof-window-b", slope, at(700 + 500, 500), undefined, size))),
    ).toEqual([
      { level: "ERROR", id: "roof-window-a", message: "overlaps roof-window-b on roof-plane-slope" },
      { level: "ERROR", id: "roof-window-b", message: "overlaps roof-window-a on roof-plane-slope" },
    ]);
  });

  it("does not compare windows on different planes", () => {
    const a = roofWindow("roof-window-a", slope, at(500, 500), undefined, size);
    expect(checkRoofWindows(withWindows(a, roofWindow("roof-window-b", ell, at(500, 500), undefined, size)))).toEqual(
      [],
    );
  });

  it("checks a roof window's design like a window's", () => {
    const m = withWindows(
      { ...roofWindow("roof-window-door", slope, at(500, 500), undefined, size), componentId: "door-type-external" },
      {
        ...roofWindow("roof-window-short", slope, at(2000, 500), undefined, { width: mm(780), height: mm(150) }),
        componentId: "frame-100",
      },
    );
    m.components!.windows.push({ id: "frame-100", name: "Heavy frame", frame: { width: mm(100) } });
    expect(checkComponents(m)).toEqual([
      { level: "ERROR", id: "roof-window-door", message: "componentId door-type-external is a door component" },
      {
        level: "ERROR",
        id: "roof-window-short",
        message: "200 mm of frame leave no glass up: the window is only 150 mm high",
      },
    ]);
  });
});

describe("checkDormers", () => {
  /** The same 45° plane as the roof-window tests, rising to +y from eaves along x. */
  const slope = roofPlane(
    "roof-plane-slope",
    [pt(mm(0), mm(0)), pt(mm(4000), mm(0)), pt(mm(4000), mm(3000)), pt(mm(0), mm(3000))],
    {
      eaves: { start: pt(mm(0), mm(0)), end: pt(mm(4000), mm(0)) },
      eavesHeight: mm(2400),
      pitch: deg(45),
      thickness: mm(200),
    },
  );
  const at = (alongEaves: number, upSlope: number) => ({ alongEaves: mm(alongEaves), upSlope: mm(upSlope) });
  const size = {
    width: mm(1500),
    depth: mm(2705), // the shed roof meets the 45° host roof at the back
    frontHeight: mm(1400),
    wallThickness: mm(100),
    roofThickness: mm(150),
  };
  const win = { width: mm(900), height: mm(1000), sillHeight: mm(300) };
  const make = (over: Partial<Dormer> = {}, id = "dormer-a"): Dormer => ({
    ...makeDormer(id, slope, at(1000, 1000), size, { kind: "shed", pitch: deg(15) }, win),
    ...over,
  });
  const withDormers = (...dormers: Dormer[]) => {
    const m = model();
    m.storeys[0]!.roofs = [makeRoof("roof-a", [slope])];
    m.storeys[0]!.dormers = dormers;
    return m;
  };

  it("accepts a dormer well inside its plane", () => {
    expect(checkDormers(withDormers(make()))).toEqual([]);
  });

  it("reports a plane that is not on the dormer's storey, or a roof's own id", () => {
    expect(checkDormers(withDormers(make({ roofPlaneId: "roof-plane-other" })))).toEqual([
      {
        level: "ERROR",
        id: "dormer-a",
        message: "roofPlaneId roof-plane-other is not a roof plane on this storey",
      },
    ]);
    expect(checkDormers(withDormers(make({ roofPlaneId: "roof-a" }))).map((i) => i.message)).toEqual([
      "roofPlaneId roof-a is not a roof plane on this storey",
    ]);
  });

  it("reports an opening that leaves the plane at the underside or the top surface", () => {
    expect(checkDormers(withDormers(make({ offsetUpSlope: mm(3500) }))).map((i) => i.message)).toContain(
      "leaves its plane's underside by 1962 mm",
    );
    expect(checkDormers(withDormers(make({ offsetUpSlope: mm(20) }))).map((i) => i.message)).toContain(
      "leaves its plane's top surface by 180 mm",
    );
  });

  it("reports a roof whose lowest back edge is below the host roof", () => {
    const low = make({
      frontHeight: mm(500),
      roof: { kind: "shed", pitch: deg(0) },
      window: { width: mm(500), height: mm(200), sillHeight: mm(100) },
    });
    expect(checkDormers(withDormers(low)).map((i) => i.message)).toContain(
      "its roof does not meet the host roof at its back: the lowest back edge is 1413 mm below it",
    );
    const gable = make({
      frontHeight: mm(500),
      roof: { kind: "gabled", pitch: deg(40) },
      window: { width: mm(500), height: mm(200), sillHeight: mm(100) },
    });
    expect(checkDormers(withDormers(gable)).map((i) => i.message)).toContain(
      "its roof does not meet the host roof at its back: the lowest back edge is 1413 mm below it",
    );
  });

  it("accepts a gable whose eave just meets the host roof", () => {
    const meets = make({
      depth: mm(1980), // the gable eave meets the 45° host roof at the back
      frontHeight: mm(1400),
      roof: { kind: "gabled", pitch: deg(40) },
      window: { width: mm(500), height: mm(200), sillHeight: mm(100) },
    });
    expect(checkDormers(withDormers(meets))).toEqual([]);
  });

  it("reports a gable whose ridge would meet the host roof beyond its plane", () => {
    const high = make({
      offsetUpSlope: mm(1500),
      depth: mm(1980),
      frontHeight: mm(1400),
      roof: { kind: "gabled", pitch: deg(40) },
      window: { width: mm(500), height: mm(200), sillHeight: mm(100) },
    });
    const messages = checkDormers(withDormers(high)).map((i) => i.message);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatch(/^its ridge meets the host roof \d+ mm beyond its plane's top surface$/);
  });

  it("reports a dormer too shallow for its two walls", () => {
    const shallow = make({
      depth: mm(100),
      wallThickness: mm(200),
      window: { width: mm(200), height: mm(200), sillHeight: mm(100) },
    });
    expect(checkDormers(withDormers(shallow)).map((i) => i.message)).toContain(
      "its depth leaves no room behind its front wall",
    );
  });

  it("reports a window too wide or too tall for its front wall", () => {
    expect(
      checkDormers(withDormers(make({ window: { width: mm(1400), height: mm(1000), sillHeight: mm(300) } }))).map(
        (i) => i.message,
      ),
    ).toContain("its window is wider than its front wall");
    expect(
      checkDormers(withDormers(make({ window: { width: mm(900), height: mm(1200), sillHeight: mm(300) } }))).map(
        (i) => i.message,
      ),
    ).toContain("its window is taller than its front wall");
  });

  it("checks a dormer window's design like a window's", () => {
    const door = withDormers(
      make({
        window: { width: mm(900), height: mm(1000), sillHeight: mm(300), componentId: "door-type-external" },
      }),
    );
    expect(checkComponents(door)).toEqual([
      { level: "ERROR", id: "dormer-a#window", message: "componentId door-type-external is a door component" },
    ]);
    const heavy = withDormers(
      make({ window: { width: mm(150), height: mm(1000), sillHeight: mm(300), componentId: "frame-100" } }),
    );
    heavy.components!.windows.push({ id: "frame-100", name: "Heavy frame", frame: { width: mm(100) } });
    expect(checkComponents(heavy).map((i) => i.message)).toContain(
      "200 mm of frame leave no glass across: the window is only 150 mm wide",
    );
  });

  it("reports a dormer and a roof window that overlap on one plane", () => {
    const m = withDormers(make());
    m.storeys[0]!.openings.push(
      roofWindow("roof-window-a", slope, at(1000, 1000), undefined, { width: mm(900), height: mm(900) }),
    );
    expect(
      checkModel(m)
        .map((i) => i.message)
        .sort(),
    ).toEqual(["overlaps dormer-a on roof-plane-slope", "overlaps roof-window-a on roof-plane-slope"]);
  });

  it("reports a roof window under a gabled dormer's roof, behind its opening", () => {
    // The opening ends 2980 mm up the slope; the roof runs on until its ridge meets the host roof.
    const gable = make({
      depth: mm(1980),
      roof: { kind: "gabled", pitch: deg(40) },
      window: { width: mm(500), height: mm(200), sillHeight: mm(100) },
    });
    const m = withDormers(gable);
    m.storeys[0]!.openings.push(
      roofWindow("roof-window-a", slope, at(1500, 3100), undefined, { width: mm(500), height: mm(500) }),
    );
    expect(
      checkModel(m)
        .map((i) => i.message)
        .sort(),
    ).toEqual(["overlaps dormer-a on roof-plane-slope", "overlaps roof-window-a on roof-plane-slope"]);
  });

  it("reports two dormers that overlap, but not two that meet", () => {
    const touching = withDormers(make(), make({ offsetAlongEaves: mm(2500) }, "dormer-b"));
    expect(checkModel(touching)).toEqual([]);
    const overlapping = withDormers(make(), make({ offsetAlongEaves: mm(2400) }, "dormer-b"));
    expect(
      checkModel(overlapping)
        .map((i) => i.message)
        .sort(),
    ).toEqual(["overlaps dormer-a on roof-plane-slope", "overlaps dormer-b on roof-plane-slope"]);
  });
});

describe("checkComponents", () => {
  it("accepts the cottage, whose openings all name a component of their kind", () => {
    expect(checkComponents(model())).toEqual([]);
  });

  it("reports a componentId that is not in components, against the opening", () => {
    const m = model();
    opening(m, "door-living").componentId = "door-type-missing";
    expect(checkComponents(m)).toEqual([
      { level: "ERROR", id: "door-living", message: "componentId door-type-missing is not in components" },
    ]);
  });

  it("reports a door that names a window component", () => {
    const m = model();
    opening(m, "door-living").componentId = "window-type-sash";
    expect(checkComponents(m)).toEqual([
      { level: "ERROR", id: "door-living", message: "componentId window-type-sash is a window component" },
    ]);
  });

  it("accepts openings without a component, and models without components", () => {
    const m = model();
    delete m.components;
    for (const s of m.storeys) {
      for (const o of s.openings) delete o.componentId;
      for (const d of s.dormers ?? []) delete d.window.componentId;
    }
    expect(checkComponents(m)).toEqual([]);
  });
});

describe("checkIds", () => {
  it("reports a duplicate room id once, against that id", () => {
    const m = model();
    m.storeys[0]!.rooms[1]!.id = m.storeys[0]!.rooms[0]!.id;
    expect(checkIds(m)).toEqual([{ level: "ERROR", id: "room-living", message: "id is used by two rooms" }]);
  });

  it("reports an element and a component that share an id", () => {
    const m = model();
    m.components!.windows[0]!.id = "wall-south";
    expect(checkIds(m)).toEqual([
      { level: "ERROR", id: "wall-south", message: "id is used by a wall and a window component" },
    ]);
  });

  it("keeps the component-specific message for two components with one id", () => {
    const m = model();
    m.components!.windows.push({ ...m.components!.doors[0]! });
    expect(checkIds(m)).toEqual([{ level: "ERROR", id: "door-type-external", message: "component id is used twice" }]);
  });
});

describe("checkRailings", () => {
  it("reports a railing whose start and end are the same", () => {
    const m = model();
    m.storeys[0]!.railings = [
      { id: "railing-a", start: { x: mm(0), y: mm(0) }, end: { x: mm(0), y: mm(0) }, height: mm(900) },
    ];
    expect(checkRailings(m)).toEqual([
      { level: "ERROR", id: "railing-a", message: "zero-length railing cannot be written to IFC" },
    ]);
  });

  it("joins the unique id space", () => {
    const m = model();
    m.storeys[0]!.railings = [
      { id: "wall-south", start: { x: mm(0), y: mm(0) }, end: { x: mm(1000), y: mm(0) }, height: mm(900) },
    ];
    expect(checkIds(m)).toEqual([{ level: "ERROR", id: "wall-south", message: "id is used by a wall and a railing" }]);
  });
});

describe("checkFurnishings", () => {
  type Furnishings = NonNullable<BuildingModel["storeys"][number]["furnishings"]>;
  const at = (x: number, y: number) => ({ x: mm(x), y: mm(y) });
  /** The cottage with furnishings on its ground storey; the south wall's inner face is at y = 200 and the north's at y = 5800. */
  const furnished = (...furnishings: Furnishings): BuildingModel => {
    const m = model();
    m.storeys[0]!.furnishings = furnishings;
    return m;
  };

  it("accepts a table in the middle of a room", () => {
    expect(checkFurnishings(furnished({ id: "table-a", kind: "table", at: at(2000, 1800) }))).toEqual([]);
  });

  it("reports a bed 100 mm into a wall, against the bed and naming the wall", () => {
    const m = furnished({ id: "bed-a", kind: "bed", at: at(2000, 1100) });
    expect(checkFurnishings(m)).toEqual([
      { level: "ERROR", id: "bed-a", message: "bed overlaps the body of wall-south" },
    ]);
  });

  it("allows a basin standing against a wall face", () => {
    // 450 mm deep, so a centre 225 mm from the north wall's inner face at y = 5800 touches it.
    expect(checkFurnishings(furnished({ id: "wash-basin-a", kind: "wash-basin", at: at(2000, 5575) }))).toEqual([]);
    expect(checkFurnishings(furnished({ id: "wash-basin-a", kind: "wash-basin", at: at(2000, 5576) }))).toHaveLength(1);
  });

  it("reports a rotated sofa with a corner in a wall", () => {
    const m = furnished({ id: "sofa-a", kind: "sofa", at: at(1500, 700), rotation: deg(30) });
    expect(checkFurnishings(m)).toEqual([
      { level: "ERROR", id: "sofa-a", message: "sofa overlaps the body of wall-south" },
    ]);
  });

  it("names every wall a furnishing overlaps", () => {
    const m = furnished({ id: "bed-a", kind: "bed", at: at(800, 1100) });
    expect(checkFurnishings(m).map((i) => i.message)).toEqual([
      "bed overlaps the body of wall-south",
      "bed overlaps the body of wall-west",
    ]);
  });

  it("ignores a wall on another storey", () => {
    const m = model();
    m.storeys.push({
      id: "storey-first",
      name: "First",
      elevation: mm(2700),
      walls: [],
      openings: [],
      slabs: [],
      rooms: [],
      furnishings: [{ id: "bed-a", kind: "bed", at: at(2000, 1100) }],
    });
    expect(checkFurnishings(m)).toEqual([]);
  });

  it("does not check furnishings against each other", () => {
    const m = furnished(
      { id: "table-a", kind: "table", at: at(2000, 1800) },
      { id: "chair-a", kind: "chair", at: at(2000, 1800) },
    );
    expect(checkFurnishings(m)).toEqual([]);
  });

  it("joins the unique id space and the model checks", () => {
    const m = furnished({ id: "room-living", kind: "sofa", at: at(2000, 1800) });
    expect(checkIds(m)).toEqual([
      { level: "ERROR", id: "room-living", message: "id is used by a room and a furnishing" },
    ]);
    const walled = furnished({ id: "bed-a", kind: "bed", at: at(2000, 1100) });
    expect(checkModel(walled).map((i) => i.id)).toContain("bed-a");
  });
});

describe("checkRoofs", () => {
  const ridgePitch = deg((Math.atan(3200 / 4512) * 180) / Math.PI);
  const front = (over: Partial<Parameters<typeof roofPlane>[2]> = {}, id = "roof-plane-front") =>
    roofPlane(id, [pt(mm(0), mm(0)), pt(mm(4512), mm(0)), pt(mm(4512), mm(6000)), pt(mm(0), mm(6000))], {
      eaves: { start: pt(mm(0), mm(6000)), end: pt(mm(0), mm(0)) },
      eavesHeight: mm(0),
      pitch: ridgePitch,
      thickness: mm(200),
      ...over,
    });
  const rear = (over: Partial<Parameters<typeof roofPlane>[2]> = {}, id = "roof-plane-rear") =>
    roofPlane(id, [pt(mm(4512), mm(6000)), pt(mm(4512), mm(0)), pt(mm(9024), mm(0)), pt(mm(9024), mm(6000))], {
      eaves: { start: pt(mm(9024), mm(0)), end: pt(mm(9024), mm(6000)) },
      eavesHeight: mm(0),
      pitch: ridgePitch,
      thickness: mm(200),
      ...over,
    });
  const withRoofs = (...roofs: ReturnType<typeof makeRoof>[]) => {
    const m = model();
    m.storeys[0]!.roofs = roofs;
    return m;
  };

  it("accepts a gable whose planes meet at the ridge", () => {
    expect(checkRoofs(withRoofs(makeRoof("roof-a", [front(), rear()])))).toEqual([]);
  });

  it("reports a ridge the planes do not meet at, against the later plane", () => {
    // 3100 mm at the ridge, against the front plane's 3200.
    const low = deg((Math.atan(3100 / 4512) * 180) / Math.PI);
    expect(checkRoofs(withRoofs(makeRoof("roof-a", [front(), rear({ pitch: low })])))).toEqual([
      {
        level: "ERROR",
        id: "roof-plane-rear",
        message: "does not meet roof-plane-front along their shared edge: the undersides differ by 100 mm",
      },
    ]);
  });

  it("does not compare planes of different roofs", () => {
    const low = deg(20);
    expect(checkRoofs(withRoofs(makeRoof("roof-a", [front()]), makeRoof("roof-b", [rear({ pitch: low })])))).toEqual(
      [],
    );
  });

  it("reports a zero-length eaves line", () => {
    const flat = front({ eaves: { start: pt(mm(0), mm(0)), end: pt(mm(0), mm(0)) } });
    expect(checkRoofs(withRoofs(makeRoof("roof-a", [flat, rear()])))).toEqual([
      {
        level: "ERROR",
        id: "roof-plane-front",
        message: "eaves line has no length, so it gives the slope no direction",
      },
    ]);
  });

  it("joins the unique id space, its planes included", () => {
    const slabId = model().storeys[0]!.slabs[0]!.id;
    expect(checkIds(withRoofs(makeRoof("roof-a", [front({}, slabId)])))).toEqual([
      { level: "ERROR", id: slabId, message: "id is used by a slab and a roof plane" },
    ]);
    expect(checkIds(withRoofs(makeRoof("roof-a", [front({}, "roof-a")])))).toEqual([
      { level: "ERROR", id: "roof-a", message: "id is used by a roof and a roof plane" },
    ]);
  });

  it("checks a plane's outline is a simple polygon", () => {
    const bow = roofPlane(
      "roof-plane-bow",
      [pt(mm(0), mm(0)), pt(mm(1000), mm(1000)), pt(mm(1000), mm(0)), pt(mm(0), mm(1000))],
      {
        eaves: { start: pt(mm(0), mm(1000)), end: pt(mm(0), mm(0)) },
        eavesHeight: mm(0),
        pitch: deg(30),
        thickness: mm(200),
      },
    );
    const issues = checkOutlines(withRoofs(makeRoof("roof-a", [bow])));
    expect(issues.length).toBeGreaterThan(0);
    expect(issues.every((i) => i.id === "roof-plane-bow" && i.level === "ERROR")).toBe(true);
  });
});

describe("checkWalls", () => {
  it("reports a wall whose start and end are the same", () => {
    const m = model();
    const w = wall(m, "wall-south");
    w.end = { ...w.start };
    expect(checkWalls(m)).toEqual([
      { level: "ERROR", id: "wall-south", message: "zero-length wall cannot be written to IFC" },
    ]);
  });

  it("reports a pitched profile that does not span the wall", () => {
    const m = model();
    m.storeys[0]!.walls = [
      makeWall("wall-gable", pt(mm(0), mm(0)), pt(mm(4000), mm(0)), {
        thickness: mm(200),
        profile: [
          { along: mm(0), up: mm(1200) },
          { along: mm(3900), up: mm(1200) },
        ],
      }),
    ];
    expect(checkWalls(m)).toEqual([
      { level: "ERROR", id: "wall-gable", message: "profile must span the wall from along 0 to its length" },
    ]);
  });

  it("accepts a pitched profile that spans the wall", () => {
    const m = model();
    m.storeys[0]!.walls = [
      makeWall("wall-gable", pt(mm(0), mm(0)), pt(mm(4000), mm(0)), {
        thickness: mm(200),
        profile: [
          { along: mm(0), up: mm(1200) },
          { along: mm(4000), up: mm(1200) },
        ],
      }),
    ];
    expect(checkWalls(m)).toEqual([]);
  });
});

describe("checkOpenings", () => {
  it("reports an opening whose wall is not on its storey", () => {
    const m = model();
    opening(m, "door-living").wallId = "wall-missing";
    expect(checkOpenings(m)).toEqual([
      { level: "ERROR", id: "door-living", message: "wallId wall-missing is not a wall on this storey" },
    ]);
  });

  it("reports an opening past the wall end and one above the wall top", () => {
    const m = model();
    const o = opening(m, "door-living");
    const w = wall(m, o.wallId);
    o.offsetAlongWall = mm(wallLength(w));
    expect(checkOpenings(m)).toEqual([
      { level: "ERROR", id: "door-living", message: `opening is ${o.width} mm past the wall end` },
    ]);
    o.offsetAlongWall = mm(0);
    o.sillHeight = mm(wallHeight(w));
    expect(checkOpenings(m)).toEqual([
      { level: "ERROR", id: "door-living", message: `opening is ${o.height} mm above the wall top` },
    ]);
  });

  it("reports two openings that cut the same wall volume against both", () => {
    const m = model();
    const door = opening(m, "door-front");
    const window = opening(m, "window-living");
    window.offsetAlongWall = door.offsetAlongWall;
    expect(checkOpenings(m)).toEqual([
      { level: "ERROR", id: "door-front", message: "opening overlaps window-living" },
      { level: "ERROR", id: "window-living", message: "opening overlaps door-front" },
    ]);
  });

  it("allows openings that touch at an edge", () => {
    const m = model();
    const door = opening(m, "door-front");
    const window = opening(m, "window-living");
    window.offsetAlongWall = mm(door.offsetAlongWall - window.width);
    expect(checkOpenings(m)).toEqual([]);
  });

  describe("with splayed reveals", () => {
    // A 6 m wall, 400 mm thick, so a 45° reveal splays each jamb 200 mm at its face.
    const w = makeWall("wall-a", pt(mm(0), mm(0)), pt(metres(6), mm(0)), { thickness: mm(400), height: metres(2.4) });
    const size = { width: mm(1200), height: metres(1.2), sillHeight: mm(900) };
    const reveal = (face: Reveal["face"]): Reveal => ({ face, angle: deg(45) });
    const withOpenings = (...openings: ReturnType<typeof makeWindow>[]): BuildingModel => {
      const m = model();
      m.storeys[0]!.walls = [w];
      m.storeys[0]!.openings = openings;
      return m;
    };

    it("reports a reveal past the wall start or end at its splayed face", () => {
      expect(checkOpenings(withOpenings(makeWindow("window-a", w, mm(100), size, reveal("left"))))).toEqual([
        { level: "ERROR", id: "window-a", message: "opening is 100 mm past the wall start" },
      ]);
      expect(checkOpenings(withOpenings(makeWindow("window-a", w, mm(4700), size, reveal("right"))))).toEqual([
        { level: "ERROR", id: "window-a", message: "opening is 100 mm past the wall end" },
      ]);
      expect(checkOpenings(withOpenings(makeWindow("window-a", w, mm(200), size, reveal("left"))))).toEqual([]);
    });

    it("reports reveals that meet at the face they both splay to", () => {
      const a = makeWindow("window-a", w, mm(1000), size, reveal("left"));
      const b = makeWindow("window-b", w, mm(2500), size, reveal("left")); // 300 mm clear of window-a
      expect(checkOpenings(withOpenings(a, b))).toEqual([
        { level: "ERROR", id: "window-a", message: "opening overlaps window-b" },
        { level: "ERROR", id: "window-b", message: "opening overlaps window-a" },
      ]);
    });

    it("allows reveals on opposite faces that stop short of each other", () => {
      const a = makeWindow("window-a", w, mm(1000), size, reveal("left"));
      const b = makeWindow("window-b", w, mm(2500), size, reveal("right"));
      expect(checkOpenings(withOpenings(a, b))).toEqual([]);
    });

    it("reports a reveal that reaches into a square opening", () => {
      const a = makeWindow("window-a", w, mm(1000), size, reveal("left"));
      const b = makeWindow("window-b", w, mm(2300), size); // 100 mm clear, inside window-a's 200 mm splay
      expect(checkOpenings(withOpenings(a, b)).map((i) => i.id)).toEqual(["window-a", "window-b"]);
    });
  });

  describe("with a pitched top", () => {
    // A 4 m gable wall: eaves 1200 at both ends, ridge 2600 at mid-span.
    const w = makeWall("wall-gable", pt(mm(0), mm(0)), pt(mm(4000), mm(0)), {
      thickness: mm(200),
      profile: [
        { along: mm(0), up: mm(1200) },
        { along: mm(2000), up: mm(2600) },
        { along: mm(4000), up: mm(1200) },
      ],
    });
    const withOpenings = (...openings: ReturnType<typeof makeWindow>[]): BuildingModel => {
      const m = model();
      m.storeys[0]!.walls = [w];
      m.storeys[0]!.openings = openings;
      return m;
    };

    it("reports a window poking above the low eaves end of the slope", () => {
      // Over [100, 1300] the top edge's lowest point is 1270 mm, at the near jamb.
      const o = makeWindow("window-eaves", w, mm(100), { width: mm(1200), height: mm(1400), sillHeight: mm(0) });
      expect(checkOpenings(withOpenings(o))).toEqual([
        { level: "ERROR", id: "window-eaves", message: "opening is 130 mm above the wall top" },
      ]);
    });

    it("allows a window that fits under the ridge", () => {
      const o = makeWindow("window-ridge", w, mm(1400), { width: mm(1200), height: mm(1500), sillHeight: mm(0) });
      expect(checkOpenings(withOpenings(o))).toEqual([]);
    });
  });
});

describe("checkRecesses", () => {
  // A 4 m wall, 450 mm thick and 2400 mm high, with nothing else on the storey.
  const w = makeWall("wall-gable", pt(mm(0), mm(0)), pt(mm(4000), mm(0)), { thickness: mm(450), height: mm(2400) });
  const recess = (over: Partial<Recess> = {}): Recess => ({
    id: "recess-a",
    wallId: "wall-gable",
    face: "left",
    offsetAlongWall: mm(700),
    width: mm(700),
    depth: mm(200),
    sillHeight: mm(0),
    height: mm(2400),
    ...over,
  });
  const withRecesses = (recesses: Recess[], ...openings: ReturnType<typeof makeWindow>[]): BuildingModel => {
    const m = model();
    m.storeys[0]!.walls = [w];
    m.storeys[0]!.openings = openings;
    m.storeys[0]!.recesses = recesses;
    return m;
  };

  it("allows a recess that fits, and a storey with none", () => {
    expect(checkRecesses(withRecesses([recess()]))).toEqual([]);
    expect(checkRecesses(model())).toEqual([]);
  });

  it("reports a recess whose wall is not on its storey", () => {
    expect(checkRecesses(withRecesses([recess({ wallId: "wall-missing" })]))).toEqual([
      { level: "ERROR", id: "recess-a", message: "wallId wall-missing is not a wall on this storey" },
    ]);
  });

  it("reports a recess whose wall is on another storey", () => {
    const m = withRecesses([recess({ wallId: "wall-south" })]);
    expect(checkRecesses(m).map((i) => i.message)).toEqual(["wallId wall-south is not a wall on this storey"]);
  });

  it("reports a recess past the wall end and one above the wall top", () => {
    expect(checkRecesses(withRecesses([recess({ offsetAlongWall: mm(3500) })]))).toEqual([
      { level: "ERROR", id: "recess-a", message: "recess is 200 mm past the wall end" },
    ]);
    expect(checkRecesses(withRecesses([recess({ sillHeight: mm(300) })]))).toEqual([
      { level: "ERROR", id: "recess-a", message: "recess is 300 mm above the wall top" },
    ]);
  });

  it("reports a recess above the low end of a gable's top edge", () => {
    const gable = makeWall("wall-gable", pt(mm(0), mm(0)), pt(mm(4000), mm(0)), {
      thickness: mm(450),
      profile: [
        { along: mm(0), up: mm(1200) },
        { along: mm(2000), up: mm(2600) },
        { along: mm(4000), up: mm(1200) },
      ],
    });
    const m = withRecesses([recess({ offsetAlongWall: mm(100), width: mm(1200), height: mm(1400) })]);
    m.storeys[0]!.walls = [gable];
    expect(checkRecesses(m).map((i) => i.message)).toEqual(["recess is 130 mm above the wall top"]);
  });

  it("reports a recess as deep as its wall, but allows one a millimetre short", () => {
    expect(checkRecesses(withRecesses([recess({ depth: mm(450) })])).map((i) => i.message)).toEqual([
      "recess is as deep as its 450 mm wall (450 mm); a hole right through a wall is an opening",
    ]);
    expect(checkRecesses(withRecesses([recess({ depth: mm(449) })]))).toEqual([]);
  });

  it("reports two recesses in one face that cut the same volume, against the later one", () => {
    const later = recess({ id: "recess-b", offsetAlongWall: mm(1000) });
    expect(checkRecesses(withRecesses([recess(), later]))).toEqual([
      { level: "ERROR", id: "recess-b", message: "recess overlaps recess-a" },
    ]);
  });

  it("allows recesses that touch at an edge, are at different heights, or are in opposite faces", () => {
    const beside = recess({ id: "recess-b", offsetAlongWall: mm(1400) });
    expect(checkRecesses(withRecesses([recess(), beside]))).toEqual([]);
    const above = recess({ id: "recess-b", sillHeight: mm(1200), height: mm(600) });
    const low = recess({ height: mm(1200) });
    expect(checkRecesses(withRecesses([low, above]))).toEqual([]);
    const behind = recess({ id: "recess-b", face: "right" });
    expect(checkRecesses(withRecesses([recess(), behind]))).toEqual([]);
  });

  it("reports a recess over a window, but allows one beside it", () => {
    const window = makeWindow("window-a", w, mm(1000), { width: mm(1200), height: mm(1200), sillHeight: mm(900) });
    expect(checkRecesses(withRecesses([recess({ offsetAlongWall: mm(1500) })], window))).toEqual([
      { level: "ERROR", id: "recess-a", message: "recess overlaps window-a" },
    ]);
    expect(checkRecesses(withRecesses([recess({ offsetAlongWall: mm(2200) })], window))).toEqual([]);
    expect(checkRecesses(withRecesses([recess({ offsetAlongWall: mm(1500), height: mm(900) })], window))).toEqual([]);
  });

  it("leaves a recess on a zero-length wall to checkWalls, which reports the wall", () => {
    const point = makeWall("wall-gable", pt(mm(0), mm(0)), pt(mm(0), mm(0)), { thickness: mm(450), height: mm(2400) });
    const m = withRecesses([recess()]);
    m.storeys[0]!.walls = [point];
    expect(checkRecesses(m)).toEqual([]);
    expect(checkWalls(m).map((i) => i.id)).toEqual(["wall-gable"]);
  });

  it("reports a recess within a window's splay, which reaches further than its width", () => {
    // A 450 mm wall, so a 45° reveal splays each jamb 225 mm at the left face: the window reaches 775 to 2425 there.
    const splayed = makeWindow(
      "window-a",
      w,
      mm(1000),
      { width: mm(1200), height: mm(1200), sillHeight: mm(900) },
      { face: "left", angle: deg(45) },
    );
    const clear = withRecesses([recess({ offsetAlongWall: mm(2200), width: mm(200) })], splayed);
    expect(checkRecesses(clear).map((i) => i.message)).toEqual(["recess overlaps window-a"]);
    // 2200 is past the window's own 1000 to 2200, so only the splay makes it overlap: a square window does not.
    const square = makeWindow("window-a", w, mm(1000), { width: mm(1200), height: mm(1200), sillHeight: mm(900) });
    expect(checkRecesses(withRecesses([recess({ offsetAlongWall: mm(2200), width: mm(200) })], square))).toEqual([]);
  });

  it("allows recesses in the same face at the same place on different walls", () => {
    const other = makeWall("wall-other", pt(mm(0), mm(5000)), pt(mm(4000), mm(5000)), {
      thickness: mm(450),
      height: mm(2400),
    });
    const m = withRecesses([recess(), recess({ id: "recess-b", wallId: "wall-other" })]);
    m.storeys[0]!.walls = [w, other];
    expect(checkRecesses(m)).toEqual([]);
  });

  it("is part of checkModel", () => {
    const m = withRecesses([recess({ depth: mm(450) })]);
    expect(checkModel(m).map((i) => i.message)).toContain(
      "recess is as deep as its 450 mm wall (450 mm); a hole right through a wall is an opening",
    );
  });
});

describe("checkIds with recesses", () => {
  it("reports a recess that reuses a wall's id", () => {
    const m = model();
    m.storeys[0]!.recesses = [
      {
        id: "wall-south",
        wallId: "wall-south",
        face: "left",
        offsetAlongWall: mm(0),
        width: mm(500),
        depth: mm(50),
        sillHeight: mm(0),
        height: mm(500),
      },
    ];
    expect(checkIds(m)).toEqual([{ level: "ERROR", id: "wall-south", message: "id is used by a wall and a recess" }]);
  });
});

describe("checkOutlines", () => {
  it("reports a self-intersecting room", () => {
    const m = model();
    m.storeys[0]!.rooms[0]!.outline = [
      pt(mm(0), mm(0)),
      pt(mm(1000), mm(1000)),
      pt(mm(1000), mm(0)),
      pt(mm(0), mm(1000)),
    ];
    expect(checkOutlines(m)).toContainEqual({ level: "ERROR", id: "room-living", message: "outline crosses itself" });
  });

  it("reports a self-intersecting dimension outline", () => {
    const m = model();
    m.storeys[0]!.rooms[0]!.dimensionOutline = [
      pt(mm(0), mm(0)),
      pt(mm(1000), mm(1000)),
      pt(mm(1000), mm(0)),
      pt(mm(0), mm(1000)),
    ];
    expect(checkOutlines(m)).toContainEqual({
      level: "ERROR",
      id: "room-living",
      message: "dimension outline: outline crosses itself",
    });
  });

  it("reports a slab that repeats its first point", () => {
    const m = model();
    const slab = m.storeys[0]!.slabs[0]!;
    slab.outline = [slab.outline[0]!, slab.outline[1]!, slab.outline[2]!, slab.outline[0]!];
    expect(checkOutlines(m)).toEqual([
      { level: "ERROR", id: "slab-ground", message: "outline repeats its first point at the end" },
    ]);
  });
});

describe("checkChimneys", () => {
  const chimneyOf = (m: BuildingModel) => m.storeys[0]!.chimneys![0]!;

  it("accepts the every-kind fixture and a stack reaching below its storey", () => {
    expect(checkChimneys(model(everyKind))).toEqual([]);
    const m = model(everyKind);
    chimneyOf(m).bottom = mm(-2400);
    expect(checkChimneys(m)).toEqual([]);
  });

  it("reports a chimney with no plan run", () => {
    const m = model(everyKind);
    chimneyOf(m).end = { ...chimneyOf(m).start };
    expect(checkChimneys(m).map((i) => i.message)).toContain(
      "chimney has no plan run, so its thickness has no direction",
    );
  });

  it("reports a chimney whose top is not above its bottom", () => {
    const m = model(everyKind);
    chimneyOf(m).top = chimneyOf(m).bottom;
    expect(checkChimneys(m).map((i) => i.message)).toContain("chimney has no height: top is not above bottom");
  });
});

describe("checkCanopies", () => {
  const canopyOf = (m: BuildingModel) => m.storeys[0]!.canopies!.find((c) => c.id === "canopy-front")!;

  it("accepts the canopy fixture", () => {
    expect(checkCanopies(model(canopyFixture))).toEqual([]);
  });

  it("reports a canopy whose wall is not on its storey", () => {
    const m = model(canopyFixture);
    canopyOf(m).wallId = "wall-nowhere";
    expect(checkCanopies(m).map((i) => i.message)).toContain("wallId wall-nowhere is not a wall on this storey");
  });

  it("reports a canopy past the wall end", () => {
    const m = model(canopyFixture);
    canopyOf(m).offsetAlongWall = mm(5000);
    expect(checkCanopies(m).map((i) => i.message)).toContain("canopy is 500 mm past the wall end");
  });

  it("allows the board to overrun its wall's start onto an adjoining face", () => {
    // The porch screen carries no openings, so an overrun board clashes with nothing.
    const m = model(canopyFixture);
    const porch = m.storeys[0]!.canopies!.find((c) => c.id === "canopy-porch")!;
    porch.offsetAlongWall = mm(-100);
    expect(checkCanopies(m)).toEqual([]);
  });

  it("reports a canopy on an internal face", () => {
    const m = model(canopyFixture);
    canopyOf(m).face = "left";
    expect(checkCanopies(m).map((i) => i.message)).toContain(
      "canopy face is not an outside face: a room lies beside it",
    );
  });

  it("reports a room beside only part of the run", () => {
    // The room lies beside the run's far end only; the midpoint probe alone would miss it.
    const m = model(canopyFixture);
    m.storeys[0]!.rooms = [
      {
        id: "room-part",
        name: "Part room",
        outline: [pt(mm(2000), mm(-500)), pt(mm(3000), mm(-500)), pt(mm(3000), mm(0)), pt(mm(2000), mm(0))],
      },
    ];
    expect(checkCanopies(m).map((i) => i.message)).toContain(
      "canopy face is not an outside face: a room lies beside it",
    );
  });

  it("reports a board over an opening's head", () => {
    const m = model(canopyFixture);
    canopyOf(m).bottom = mm(1800);
    expect(checkCanopies(m).map((i) => i.message)).toContain("canopy overlaps opening door-front");
  });

  it("reports a corbel over glass", () => {
    const m = model(canopyFixture);
    canopyOf(m).corbels!.inset = mm(100);
    expect(checkCanopies(m).map((i) => i.message)).toContain("canopy corbel overlaps opening door-front");
  });

  it("reports a corbel over a lower storey's glass", () => {
    // The hood hangs on a first-floor wall stacked on the south wall, its corbels dropping past
    // the ground floor's door head: the opening is on another storey, on the same facade.
    const m = model(canopyFixture);
    const ground = m.storeys[0]!;
    const c = canopyOf(m);
    ground.canopies = ground.canopies!.filter((x) => x.id !== c.id);
    m.storeys.push({
      id: "storey-first",
      name: "First floor",
      elevation: mm(2400),
      walls: [
        makeWall("wall-south-first", pt(mm(0), mm(0)), pt(metres(6), mm(0)), {
          thickness: mm(200),
          height: metres(2.4),
        }),
      ],
      openings: [],
      slabs: [],
      rooms: [],
      canopies: [{ ...c, wallId: "wall-south-first", bottom: mm(-400), corbels: { ...c.corbels!, inset: mm(100) } }],
    });
    expect(checkCanopies(m).map((i) => i.message)).toContain("canopy corbel overlaps opening door-front");
  });

  it("reports a board top at the wall top", () => {
    const m = model(canopyFixture);
    canopyOf(m).bottom = mm(2200);
    expect(checkCanopies(m).map((i) => i.message)).toContain(
      "canopy top is not below the wall top over its run (0 mm of wall above it)",
    );
  });

  it("reports a canopy over a recess on its face", () => {
    const m = model(canopyFixture);
    m.storeys[0]!.recesses = [
      {
        id: "recess-x",
        wallId: "wall-south",
        face: "right",
        offsetAlongWall: mm(900),
        width: mm(200),
        depth: mm(100),
        sillHeight: mm(2050),
        height: mm(100),
      },
    ];
    expect(checkCanopies(m).map((i) => i.message)).toContain("canopy overlaps recess recess-x");
  });

  it("reports corbels wider than the board", () => {
    const m = model(canopyFixture);
    canopyOf(m).corbels!.width = mm(1500);
    expect(checkCanopies(m).map((i) => i.message)).toContain(
      "canopy corbels do not fit: two insets and two corbels are wider than the board",
    );
  });

  it("reports corbels that overlap each other", () => {
    // Two insets and ONE corbel fit (650 of 1000), but the two consoles overlap by 100 mm.
    const m = model(canopyFixture);
    const west = m.storeys[0]!.canopies!.find((c) => c.id === "canopy-west")!;
    west.width = mm(1000);
    west.corbels = { width: mm(450), drop: mm(450), projection: mm(200), inset: mm(100) };
    expect(checkCanopies(m).map((i) => i.message)).toContain(
      "canopy corbels do not fit: two insets and two corbels are wider than the board",
    );
  });

  it("reports corbels projecting past the board", () => {
    const m = model(canopyFixture);
    canopyOf(m).corbels!.projection = mm(300);
    expect(checkCanopies(m).map((i) => i.message)).toContain("canopy corbels project 50 mm past the board");
  });
});

describe("checkSurrounds", () => {
  const surroundOf = (m: BuildingModel) => m.storeys[0]!.surrounds!.find((s) => s.id === "surround-front")!;

  it("accepts the surround fixture", () => {
    expect(checkSurrounds(model(surroundFixture))).toEqual([]);
  });

  it("reports a surround whose wall is not on its storey", () => {
    const m = model(surroundFixture);
    surroundOf(m).wallId = "wall-nowhere";
    expect(checkSurrounds(m).map((i) => i.message)).toContain("wallId wall-nowhere is not a wall on this storey");
  });

  it("reports an inner rectangle past the wall end", () => {
    const m = model(surroundFixture);
    surroundOf(m).offsetAlongWall = mm(5500);
    expect(checkSurrounds(m).map((i) => i.message)).toContain("surround is 500 mm past the wall end");
  });

  it("allows the band to die past a wall end", () => {
    // The porch screen is 1000 mm long; its surround's inner rectangle fits it exactly while the
    // band runs 150 mm past the far end.
    const m = model(surroundFixture);
    const porch = m.storeys[0]!.surrounds!.find((s) => s.id === "surround-porch")!;
    porch.offsetAlongWall = mm(0);
    expect(checkSurrounds(m)).toEqual([]);
  });

  it("reports a surround on an internal face", () => {
    const m = model(surroundFixture);
    surroundOf(m).face = "left";
    expect(checkSurrounds(m).map((i) => i.message)).toContain(
      "surround face is not an outside face: a room lies beside it",
    );
  });

  it("reports a jamb over an opening", () => {
    const m = model(surroundFixture);
    surroundOf(m).offsetAlongWall = mm(1200);
    expect(checkSurrounds(m).map((i) => i.message)).toContain("surround jamb overlaps opening door-front");
  });

  it("reports a head over an opening", () => {
    const m = model(surroundFixture);
    surroundOf(m).height = mm(1800);
    expect(checkSurrounds(m).map((i) => i.message)).toContain("surround head overlaps opening door-front");
  });

  it("reports a surround over a recess on its face", () => {
    const m = model(surroundFixture);
    m.storeys[0]!.recesses = [
      {
        id: "recess-x",
        wallId: "wall-south",
        face: "right",
        offsetAlongWall: mm(900),
        width: mm(200),
        depth: mm(100),
        sillHeight: mm(2150),
        height: mm(100),
      },
    ];
    expect(checkSurrounds(m).map((i) => i.message)).toContain("surround head overlaps recess recess-x");
  });
});

describe("checkModel", () => {
  it("accepts the cottage", () => {
    expect(checkModel(model())).toEqual([]);
  });

  it("runs every rule a storey collection is checked by", () => {
    for (const [collection, checks] of Object.entries(CHECKS_BY_COLLECTION)) {
      const rules: readonly unknown[] | string = checks;
      if (typeof rules === "string") continue; // a collection with no rule of its own says why
      for (const check of checks) expect(MODEL_CHECKS, `${collection}: ${check.name}`).toContain(check);
    }
  });

  it("names every rule it runs, but checkIds, checkContextGroups and checkStreets, under some storey collection", () => {
    const named = new Set(Object.values(CHECKS_BY_COLLECTION).flatMap((checks) => checks));
    const unnamed = MODEL_CHECKS.filter(
      (check) => check !== checkIds && check !== checkContextGroups && check !== checkStreets && !named.has(check),
    ).map((c) => c.name);
    expect(unnamed).toEqual([]);
  });

  it("aggregates the component, id, wall, opening and outline rules", () => {
    const m = model();
    m.storeys[0]!.rooms[1]!.id = m.storeys[0]!.rooms[0]!.id;
    wall(m, "wall-south").end = { ...wall(m, "wall-south").start };
    opening(m, "door-living").wallId = "wall-missing";
    const messages = checkModel(m).map((i) => i.message);
    expect(messages).toContain("id is used by two rooms");
    expect(messages).toContain("zero-length wall cannot be written to IFC");
    expect(messages).toContain("wallId wall-missing is not a wall on this storey");
  });
});

describe("checkStreets", () => {
  const withStreets = (...streets: ReturnType<typeof street>[]) => {
    const m = model();
    m.streets = streets;
    return m;
  };
  const picton = () =>
    street("street-picton-road", "Picton Road", pt(mm(-5700), mm(0)), pt(mm(-5700), mm(40000)), mm(7000));

  it("accepts a street whose name fits its run", () => {
    expect(checkStreets(withStreets(picton()))).toEqual([]);
  });

  it("reports a run too short for the name", () => {
    const short = street(
      "street-trafalgar-road",
      "Trafalgar Road",
      pt(mm(0), mm(-3750)),
      pt(mm(3000), mm(-3750)),
      mm(5900),
    );
    expect(checkStreets(withStreets(short))).toEqual([
      { level: "ERROR", id: "street-trafalgar-road", message: "street name does not fit its run of 3000 mm" },
    ]);
  });

  it("reports duplicate street ids", () => {
    expect(checkStreets(withStreets(picton(), { ...picton(), name: "Picton" }))).toEqual([
      { level: "ERROR", id: "street-picton-road", message: "id is used by two streets" },
    ]);
  });

  it("reports a street id clashing with a wall", () => {
    const m = withStreets({ ...picton(), id: "wall-south" });
    expect(checkStreets(m)).toEqual([
      { level: "ERROR", id: "wall-south", message: "id is used by a wall and a street" },
    ]);
  });

  it("reports a street id clashing with a context model", () => {
    const m = withStreets({ ...picton(), id: "context-neighbour" });
    m.context = [
      {
        id: "context-neighbour",
        name: "Neighbour",
        model: "example-cottage",
        at: pt(mm(0), mm(0)),
        rotation: deg(0),
      },
    ];
    expect(checkStreets(m)).toEqual([
      { level: "ERROR", id: "context-neighbour", message: "id is used by a context model and a street" },
    ]);
  });
});

describe("schemaIssue", () => {
  const Doc = z.object({
    id: z.string(),
    storeys: z.array(
      z.object({ id: z.string(), walls: z.array(z.object({ id: z.string(), thickness: z.number().positive() })) }),
    ),
  });
  const firstIssue = (schema: z.ZodType, input: unknown) => {
    const r = schema.safeParse(input);
    if (r.success) throw new Error("expected a schema failure");
    return r.error.issues[0]!;
  };

  it("attributes a nested failure to the nearest enclosing element id", () => {
    const doc = { id: "project", storeys: [{ id: "storey-ground", walls: [{ id: "wall-south", thickness: 0 }] }] };
    const issue = schemaIssue(doc, firstIssue(Doc, doc));
    expect(issue).toMatchObject({ level: "ERROR", id: "wall-south" });
    expect(issue.message).toMatch(/^schema: storeys\.0\.walls\.0\.thickness: /);
  });

  it("labels a root-level failure (root) and gives no id", () => {
    const issue = schemaIssue(5, firstIssue(Doc, 5));
    expect(issue).not.toHaveProperty("id");
    expect(issue.message).toMatch(/^schema: \(root\): /);
  });

  it("keeps the last id found when the path runs past the input", () => {
    const doc = { id: "project", storeys: [{ id: "storey-ground" }] };
    const issue = schemaIssue(doc, firstIssue(Doc, doc));
    expect(issue).toMatchObject({ level: "ERROR", id: "storey-ground" });
    expect(issue.message).toMatch(/^schema: storeys\.0\.walls: /);
  });
});
