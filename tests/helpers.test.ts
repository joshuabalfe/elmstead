/**
 * `mid`, `rectWalls`, `face`, `faceCrossing`, `centredOn`, `door`/`window` with components.
 */
import { describe, expect, it } from "vitest";
import {
  alongWall,
  canopy,
  centredOn,
  surround,
  chimney,
  deg,
  door,
  doorComponent,
  dormer,
  face,
  faceCrossing,
  furnishing,
  m,
  mid,
  mm,
  pt,
  railing,
  recess,
  rectWalls,
  roof,
  roofPlane,
  roofWindow,
  slab,
  street,
  swing,
  wall,
  wallLength,
  window,
  windowComponent,
} from "../src/backend/model/index.js";

const opts = { thickness: mm(200), height: m(2.4) };

describe("model helpers", () => {
  it("street() builds a street with only its fields, and a bend when given", () => {
    expect(
      street("street-picton-road", "Picton Road", pt(mm(-5700), mm(0)), pt(mm(-5700), mm(8425)), mm(7000)),
    ).toEqual({
      id: "street-picton-road",
      name: "Picton Road",
      from: { x: -5700, y: 0 },
      to: { x: -5700, y: 8425 },
      width: 7000,
    });
    expect(
      street("street-bent", "Bent", pt(mm(0), mm(0)), pt(mm(10000), mm(1000)), mm(6000), pt(mm(5000), mm(0))).bend,
    ).toEqual({ x: 5000, y: 0 });
  });

  it("mid() is the midpoint, rounded half up to the nearest mm", () => {
    expect(mid(mm(0), mm(1000))).toBe(500);
    expect(mid(mm(1), mm(2))).toBe(2);
    expect(mid(mm(1), mm(4))).toBe(3);
    expect(mid(mm(-1000), mm(1000))).toBe(0);
    expect(mid(mm(-3), mm(0))).toBe(-1);
    expect(Object.is(mid(mm(-1), mm(0)), 0)).toBe(true); // never -0, which would format differently
  });

  const w = rectWalls("wall", pt(mm(0), mm(0)), m(8), m(6), opts);

  it("rectWalls butts east/west walls between full-length south/north walls", () => {
    expect(w.south.start).toEqual({ x: 0, y: 0 });
    expect(w.south.end).toEqual({ x: 8000, y: 0 });
    expect(w.east.start).toEqual({ x: 8000, y: 200 });
    expect(w.east.end).toEqual({ x: 8000, y: 5800 });
    expect(w.north.start).toEqual({ x: 8000, y: 6000 });
    expect(w.west.end).toEqual({ x: 0, y: 200 });
  });

  it("wall() passes through a flat height or a pitched profile, never both", () => {
    const flat = wall("wall-flat", pt(mm(0), mm(0)), pt(mm(4000), mm(0)), { thickness: mm(200), height: mm(2400) });
    expect(flat).toMatchObject({ height: 2400, justification: "centre" });
    expect(flat).not.toHaveProperty("profile");
    const profile = [
      { along: mm(0), up: mm(0) },
      { along: mm(2000), up: mm(3200) },
      { along: mm(4000), up: mm(0) },
    ];
    const pitched = wall("wall-gable", pt(mm(0), mm(0)), pt(mm(4000), mm(0)), { thickness: mm(200), profile });
    expect(pitched.profile).toEqual(profile);
    expect(pitched).not.toHaveProperty("height");
  });

  it("face() returns inner and outer faces for walls in any direction", () => {
    expect(face(w.south, "south")).toBe(0);
    expect(face(w.south, "north")).toBe(200);
    expect(face(w.north, "south")).toBe(5800); // north wall runs westwards
    expect(face(w.east, "west")).toBe(7800);
    expect(face(w.west, "east")).toBe(200); // west wall runs southwards
    const c = wall("wall-c", pt(m(3), mm(0)), pt(m(3), m(2)), { thickness: mm(100), height: m(2.4) });
    expect([face(c, "west"), face(c, "east")]).toEqual([2950, 3050]);
    const r = wall("wall-r", pt(mm(0), mm(0)), pt(m(1), mm(0)), { ...opts, justification: "right" });
    expect([face(r, "south"), face(r, "north")]).toEqual([-200, 0]);
  });

  it("face() rejects a side the wall does not have", () => {
    expect(() => face(w.south, "east")).toThrow(/no|not axis-aligned/);
  });

  it("faceCrossing() finds where a diagonal wall's faces cross a vertical or horizontal line", () => {
    // 45° wall, 200 thick, centred on the line from (0, 0) to (1000, 1000): its faces are the lines
    // y = x ± 141.4 (200 / 2 · √2), left being the upper one.
    const d = wall("wall-d", pt(mm(0), mm(0)), pt(mm(1000), mm(1000)), opts);
    expect(faceCrossing(d, "left", "x", mm(500))).toEqual(pt(mm(500), mm(641)));
    expect(faceCrossing(d, "right", "x", mm(500))).toEqual(pt(mm(500), mm(359)));
    expect(faceCrossing(d, "left", "y", mm(0))).toEqual(pt(mm(-141), mm(0)));
    // An axis-aligned wall agrees with face().
    expect(faceCrossing(w.south, "left", "x", mm(3000)).y).toBe(face(w.south, "north"));
    expect(() => faceCrossing(w.south, "left", "y", mm(100))).toThrow(/runs along/);
  });

  it("door() and window() take a component and a size, and link to the component", () => {
    const internal = doorComponent("door-type-internal", "Internal door");
    const sash = windowComponent("window-type-sash", "Sash");
    const swing = { hinge: "end", side: "right" } as const;
    expect(door("door-a", w.south, mm(100), internal, { width: mm(800), height: m(2.1) }, swing)).toEqual({
      kind: "door",
      id: "door-a",
      wallId: "wall-south",
      offsetAlongWall: 100,
      componentId: "door-type-internal",
      width: 800,
      height: 2100,
      sillHeight: 0,
      swing,
    });
    // One design, two sizes.
    expect(
      window("window-a", w.south, mm(100), sash, { width: mm(1050), height: m(1.2), sillHeight: mm(900) }),
    ).toMatchObject({ componentId: "window-type-sash", width: 1050 });
    expect(
      window("window-b", w.south, mm(100), sash, { width: mm(950), height: m(1.2), sillHeight: mm(900) }),
    ).toMatchObject({ componentId: "window-type-sash", width: 950 });
    // A bare size still works, with no component.
    expect(window("window-b", w.south, mm(100), { width: m(1), height: m(1), sillHeight: mm(900) })).not.toHaveProperty(
      "componentId",
    );
    expect(door("door-b", w.south, mm(100), { width: mm(800), height: m(2.1) })).not.toHaveProperty("componentId");
  });

  it("window() takes an optional reveal last, with or without a component", () => {
    const sash = windowComponent("window-type-sash", "Sash");
    const size = { width: mm(1050), height: m(1.2), sillHeight: mm(900) };
    const reveal = { face: "left", angle: deg(45) } as const;
    expect(window("window-a", w.south, mm(100), sash, size, reveal)).toMatchObject({
      componentId: "window-type-sash",
      reveal: { face: "left", angle: 45 },
    });
    expect(window("window-b", w.south, mm(100), size, reveal)).toMatchObject({ width: 1050, reveal });
    expect(window("window-c", w.south, mm(100), sash, size)).not.toHaveProperty("reveal");
    expect(window("window-d", w.south, mm(100), size)).not.toHaveProperty("reveal");
  });

  it("window() records externalSill only when its size gives it", () => {
    const size = { width: mm(1050), height: m(1.2), sillHeight: mm(900) };
    expect(window("window-a", w.south, mm(100), { ...size, externalSill: false })).toMatchObject({
      externalSill: false,
    });
    expect(window("window-b", w.south, mm(100), { ...size, externalSill: true })).toMatchObject({ externalSill: true });
    expect(window("window-c", w.south, mm(100), size)).not.toHaveProperty("externalSill");
  });

  it("window() records arch only when its size gives it", () => {
    const size = { width: mm(1200), height: m(1.6), sillHeight: mm(450) };
    expect(window("window-a", w.south, mm(100), { ...size, arch: { rise: mm(600) } })).toMatchObject({
      arch: { rise: 600 },
    });
    expect(window("window-b", w.south, mm(100), size)).not.toHaveProperty("arch");
  });

  it("roofPlane() and roof() return exactly the values given, in order", () => {
    const outline = [pt(mm(0), mm(0)), pt(mm(4512), mm(0)), pt(mm(4512), mm(6000)), pt(mm(0), mm(6000))];
    const eaves = { start: pt(mm(0), mm(6000)), end: pt(mm(0), mm(0)) };
    const front = roofPlane("roof-attic-front", outline, {
      eaves,
      eavesHeight: mm(0),
      pitch: deg(35),
      thickness: mm(200),
    });
    expect(front).toEqual({ id: "roof-attic-front", outline, eaves, eavesHeight: 0, pitch: 35, thickness: 200 });
    const rear = roofPlane("roof-attic-rear", outline, {
      eaves,
      eavesHeight: mm(0),
      pitch: deg(35),
      thickness: mm(200),
    });
    expect(roof("roof-attic", [front, rear])).toEqual({ id: "roof-attic", planes: [front, rear] });
    expect(roof("roof-attic", [front], { name: "Attic roof" })).toEqual({
      id: "roof-attic",
      name: "Attic roof",
      planes: [front],
    });
  });

  it("roofWindow() places a window on its plane, with or without a design", () => {
    const outline = [pt(mm(0), mm(0)), pt(mm(4512), mm(0)), pt(mm(4512), mm(6000)), pt(mm(0), mm(6000))];
    const rear = roofPlane("roof-attic-rear", outline, {
      eaves: { start: pt(mm(0), mm(6000)), end: pt(mm(0), mm(0)) },
      eavesHeight: mm(0),
      pitch: deg(35),
      thickness: mm(200),
    });
    const velux = windowComponent("velux-mk04", "Velux MK04");
    const size = { width: mm(780), height: mm(980) };
    expect(roofWindow("roof-window-bathroom", rear, { alongEaves: mm(1200), upSlope: mm(600) }, velux, size)).toEqual({
      kind: "roofWindow",
      id: "roof-window-bathroom",
      roofPlaneId: "roof-attic-rear",
      componentId: "velux-mk04",
      offsetAlongEaves: 1200,
      offsetUpSlope: 600,
      width: 780,
      height: 980,
    });
    const plain = roofWindow("roof-window-plain", rear, { alongEaves: mm(0), upSlope: mm(0) }, undefined, size, {
      name: "Rooflight",
    });
    expect(plain).not.toHaveProperty("componentId");
    expect(plain.name).toBe("Rooflight");
  });

  it("dormer() records its placement, sizes, roof and window, with or without a design", () => {
    const outline = [pt(mm(0), mm(0)), pt(mm(4512), mm(0)), pt(mm(4512), mm(6000)), pt(mm(0), mm(6000))];
    const rear = roofPlane("roof-attic-rear", outline, {
      eaves: { start: pt(mm(0), mm(6000)), end: pt(mm(0), mm(0)) },
      eavesHeight: mm(0),
      pitch: deg(35),
      thickness: mm(200),
    });
    const casement = windowComponent("window-type-casement", "Casement");
    const size = {
      width: mm(1500),
      depth: mm(1600),
      frontHeight: mm(1200),
      wallThickness: mm(100),
      roofThickness: mm(150),
    };
    expect(
      dormer(
        "dormer-attic",
        rear,
        { alongEaves: mm(1200), upSlope: mm(800) },
        size,
        { kind: "shed", pitch: deg(15) },
        { width: mm(900), height: mm(1000), sillHeight: mm(300), component: casement },
        { name: "Rear dormer" },
      ),
    ).toEqual({
      id: "dormer-attic",
      name: "Rear dormer",
      roofPlaneId: "roof-attic-rear",
      offsetAlongEaves: 1200,
      offsetUpSlope: 800,
      width: 1500,
      depth: 1600,
      frontHeight: 1200,
      wallThickness: 100,
      roofThickness: 150,
      roof: { kind: "shed", pitch: 15 },
      window: { componentId: "window-type-casement", width: 900, height: 1000, sillHeight: 300 },
    });
    const plain = dormer(
      "dormer-plain",
      rear,
      { alongEaves: mm(0), upSlope: mm(0) },
      size,
      { kind: "gabled", pitch: deg(40) },
      { width: mm(900), height: mm(1000), sillHeight: mm(300) },
    );
    expect(plain).not.toHaveProperty("componentId");
    expect(plain).not.toHaveProperty("name");
    expect(plain.window).not.toHaveProperty("componentId");
    expect(plain.window).not.toHaveProperty("externalSill");
    const bare = dormer(
      "dormer-bare",
      rear,
      { alongEaves: mm(0), upSlope: mm(0) },
      size,
      { kind: "shed", pitch: deg(15) },
      { width: mm(900), height: mm(1000), sillHeight: mm(300), externalSill: false },
    );
    expect(bare.window).toMatchObject({ externalSill: false });
  });

  it("railing() records the bases it is given and omits both otherwise", () => {
    const a = pt(mm(0), mm(0));
    const b = pt(m(2), mm(0));
    expect(railing("railing-level", a, b, { height: mm(900) })).toEqual({
      id: "railing-level",
      start: a,
      end: b,
      height: 900,
    });
    expect(railing("railing-sloped", a, b, { height: mm(900), startBase: mm(150), endBase: mm(600) })).toMatchObject({
      startBase: 150,
      endBase: 600,
    });
    expect(railing("railing-partial", a, b, { height: mm(900), endBase: mm(600) })).not.toHaveProperty("startBase");
    expect(railing("railing-wall", a, b, { height: mm(900), mounting: "wall" })).toMatchObject({
      mounting: "wall",
    });
    expect(railing("railing-freestanding", a, b, { height: mm(900) })).not.toHaveProperty("mounting");
    expect(
      railing("railing-freestanding-explicit", a, b, { height: mm(900), mounting: "free-standing" }),
    ).toMatchObject({
      mounting: "free-standing",
    });
  });

  it("furnishing() records the options it is given and omits the rest", () => {
    const at = pt(mm(2000), mm(3000));
    expect(furnishing("sofa-a", "sofa", at)).toEqual({ id: "sofa-a", kind: "sofa", at });
    expect(
      furnishing("shelf-a", "shelf", at, {
        name: "Wall shelf",
        rotation: deg(90),
        elevationOffset: mm(900),
        width: mm(600),
        depth: mm(200),
        height: mm(300),
      }),
    ).toEqual({
      id: "shelf-a",
      kind: "shelf",
      at,
      name: "Wall shelf",
      rotation: 90,
      elevationOffset: 900,
      width: 600,
      depth: 200,
      height: 300,
    });
    expect(furnishing("bed-a", "bed", at, { width: mm(900) })).not.toHaveProperty("rotation");
    expect(furnishing("bed-a", "bed", at, { name: undefined })).not.toHaveProperty("name");
  });

  it("furnishing() rejects an unknown kind at typecheck", () => {
    // @ts-expect-error wardrobe is not in the catalogue
    furnishing("wardrobe-a", "wardrobe", pt(mm(0), mm(0)));
  });

  it("centredOn() handles walls running in either direction", () => {
    expect(centredOn(w.south, m(2), m(1.2))).toBe(1400);
    expect(centredOn(w.north, m(2), m(1.2))).toBe(5400); // starts at x=8000
    expect(() => centredOn(w.south, m(9), m(1))).toThrow(/beyond/);
  });

  it("alongWall() is the distance from the wall's start to a coordinate, in either direction", () => {
    expect(alongWall(w.south, m(2))).toBe(2000);
    expect(alongWall(w.north, m(2))).toBe(6000); // starts at x=8000
    expect(alongWall(w.west, m(1))).toBe(4800); // starts at y=5800 and runs south
    expect(() => alongWall(w.south, m(9))).toThrow(/beyond/);
    expect(() => alongWall(wall("wall-d", pt(mm(0), mm(0)), pt(m(3), m(3)), opts), m(1))).toThrow(/axis-aligned/);
  });

  describe("recess()", () => {
    const size = { width: mm(700), depth: mm(200), height: m(2.4) };

    it("turns a compass face into the wall's left or right, whichever way the wall runs", () => {
      expect(recess("r", w.south, "north", mm(100), size).face).toBe("left"); // runs east: left is north
      expect(recess("r", w.south, "south", mm(100), size).face).toBe("right");
      expect(recess("r", w.north, "south", mm(100), size).face).toBe("left"); // runs west: left is south
      expect(recess("r", w.north, "north", mm(100), size).face).toBe("right");
      expect(recess("r", w.east, "west", mm(100), size).face).toBe("left"); // runs north: left is west
      expect(recess("r", w.west, "east", mm(100), size).face).toBe("left"); // runs south: left is east
    });

    it("builds a recess on the sill by default, hosted by the wall", () => {
      expect(recess("recess-a", w.south, "north", mm(900), size)).toEqual({
        id: "recess-a",
        wallId: w.south.id,
        face: "left",
        offsetAlongWall: 900,
        width: 700,
        depth: 200,
        sillHeight: 0,
        height: 2400,
      });
      expect(recess("r", w.south, "north", mm(0), { ...size, sillHeight: mm(900), name: "Niche" })).toMatchObject({
        sillHeight: 900,
        name: "Niche",
      });
      expect(recess("r", w.south, "north", mm(0), size)).not.toHaveProperty("name");
    });

    it("rejects a face the wall does not have, and a diagonal wall", () => {
      expect(() => recess("r", w.south, "east", mm(0), size)).toThrow(/no east face/);
      expect(() => recess("r", wall("wall-d", pt(mm(0), mm(0)), pt(m(3), m(3)), opts), "north", mm(0), size)).toThrow(
        /not axis-aligned/,
      );
    });

    it("takes its position from the model's names, so it follows them", () => {
      // An alcove from the west wall's inner face to x = 1000, in the south wall's inside face.
      const alcoveFrom = (westThickness: number) => {
        const walls = rectWalls("wall", pt(mm(0), mm(0)), m(8), m(6), { thickness: mm(westThickness), height: m(2.4) });
        const inner = face(walls.west, "east");
        return recess("r", walls.south, "north", alongWall(walls.south, inner), {
          width: mm(1000 - inner),
          depth: mm(50),
          height: m(2),
        });
      };
      expect(alcoveFrom(200)).toMatchObject({ offsetAlongWall: 200, width: 800 });
      expect(alcoveFrom(300)).toMatchObject({ offsetAlongWall: 300, width: 700 });
    });

    it("takes a position centred on a coordinate, as an opening does", () => {
      expect(
        recess("r", w.south, "north", centredOn(w.south, m(4), mm(600)), { ...size, width: mm(600) }),
      ).toMatchObject({
        offsetAlongWall: 3700,
        width: 600,
      });
    });
  });

  describe("canopy()", () => {
    const size = { width: mm(1500), bottom: mm(2650), projection: mm(250), depth: mm(200) };

    it("turns a compass face into the wall's left or right, whichever way the wall runs", () => {
      expect(canopy("c", w.south, "north", mm(100), size).face).toBe("left"); // runs east: left is north
      expect(canopy("c", w.south, "south", mm(100), size).face).toBe("right");
      expect(canopy("c", w.east, "west", mm(100), size).face).toBe("left"); // runs north: left is west
      expect(canopy("c", w.west, "east", mm(100), size).face).toBe("left"); // runs south: left is east
    });

    it("builds a canopy hosted by the wall, omitting name and corbels when not given", () => {
      expect(canopy("canopy-a", w.south, "south", mm(800), size)).toEqual({
        id: "canopy-a",
        wallId: w.south.id,
        face: "right",
        offsetAlongWall: 800,
        width: 1500,
        bottom: 2650,
        projection: 250,
        depth: 200,
      });
      const corbels = { width: mm(120), drop: mm(450), projection: mm(200), inset: mm(40) };
      expect(canopy("c", w.south, "south", mm(0), { ...size, name: "Hood", corbels })).toMatchObject({
        name: "Hood",
        corbels,
      });
      expect(canopy("c", w.south, "south", mm(0), size)).not.toHaveProperty("name");
      expect(canopy("c", w.south, "south", mm(0), size)).not.toHaveProperty("corbels");
    });

    it("rejects a face the wall does not have, and a diagonal wall", () => {
      expect(() => canopy("c", w.south, "east", mm(0), size)).toThrow(/no east face/);
      expect(() => canopy("c", wall("wall-d", pt(mm(0), mm(0)), pt(m(3), m(3)), opts), "north", mm(0), size)).toThrow(
        /not axis-aligned/,
      );
    });
  });

  describe("surround()", () => {
    const size = { width: mm(1000), height: mm(2600), proud: mm(20), bandWidth: mm(200) };

    it("turns a compass face into the wall's left or right, whichever way the wall runs", () => {
      expect(surround("s", w.south, "north", mm(100), size).face).toBe("left"); // runs east: left is north
      expect(surround("s", w.south, "south", mm(100), size).face).toBe("right");
      expect(surround("s", w.east, "west", mm(100), size).face).toBe("left"); // runs north: left is west
    });

    it("builds a surround at the floor by default, hosted by the wall, omitting name", () => {
      expect(surround("surround-a", w.south, "south", mm(150), size)).toEqual({
        id: "surround-a",
        wallId: w.south.id,
        face: "right",
        offsetAlongWall: 150,
        width: 1000,
        sillHeight: 0,
        height: 2600,
        proud: 20,
        bandWidth: 200,
      });
      expect(
        surround("s", w.south, "south", mm(0), { ...size, sillHeight: mm(900), name: "Architrave" }),
      ).toMatchObject({
        sillHeight: 900,
        name: "Architrave",
      });
      expect(surround("s", w.south, "south", mm(0), size)).not.toHaveProperty("name");
    });

    it("rejects a face the wall does not have, and a diagonal wall", () => {
      expect(() => surround("s", w.south, "east", mm(0), size)).toThrow(/no east face/);
      expect(() => surround("s", wall("wall-d", pt(mm(0), mm(0)), pt(m(3), m(3)), opts), "north", mm(0), size)).toThrow(
        /not axis-aligned/,
      );
    });
  });

  describe("compass swings", () => {
    const size = { width: mm(800), height: m(2.0) };
    const diagonal = wall("wall-d", pt(mm(0), mm(0)), pt(m(3), m(3)), opts);

    it("turns the side a door opens into and its hinge end into the schema's side and hinge", () => {
      // south runs east, north runs west, east runs north, west runs south
      expect(swing(w.south, { opensInto: "north", hingeAt: "west" })).toEqual({ hinge: "start", side: "left" });
      expect(swing(w.south, { opensInto: "south", hingeAt: "east" })).toEqual({ hinge: "end", side: "right" });
      expect(swing(w.north, { opensInto: "north", hingeAt: "west" })).toEqual({ hinge: "end", side: "right" });
      expect(swing(w.east, { opensInto: "west", hingeAt: "south" })).toEqual({ hinge: "start", side: "left" });
      expect(swing(w.west, { opensInto: "east", hingeAt: "south" })).toEqual({ hinge: "end", side: "left" });
    });

    it("takes the relative words as they are, on any wall", () => {
      expect(swing(diagonal, { opensInto: "left", hingeAt: "start" })).toEqual({ hinge: "start", side: "left" });
      expect(swing(w.south, { opensInto: "right", hingeAt: "end" })).toEqual({ hinge: "end", side: "right" });
      expect(swing(w.south, { opensInto: "north", hingeAt: "end" })).toEqual({ hinge: "end", side: "left" });
    });

    it("rejects compass words on a diagonal wall, and directions the wall does not have", () => {
      expect(() => swing(diagonal, { opensInto: "north", hingeAt: "start" })).toThrow(/wall-d.*not axis-aligned/);
      expect(() => swing(diagonal, { opensInto: "left", hingeAt: "west" })).toThrow(/wall-d.*not axis-aligned/);
      expect(() => swing(w.south, { opensInto: "east", hingeAt: "west" })).toThrow(/runs along/);
      expect(() => swing(w.south, { opensInto: "north", hingeAt: "north" })).toThrow(/runs across/);
    });

    it("door() takes the compass form, and the schema's form as given", () => {
      expect(door("door-a", w.south, mm(100), size, { opensInto: "north", hingeAt: "east" }).swing).toEqual({
        hinge: "end",
        side: "left",
      });
      expect(door("door-a", w.south, mm(100), size, { hinge: "end", side: "right" }).swing).toEqual({
        hinge: "end",
        side: "right",
      });
      expect(() => door("door-a", diagonal, mm(100), size, { opensInto: "north", hingeAt: "west" })).toThrow(
        /door-a.*wall-d/,
      );
      expect(() => door("door-a", w.south, mm(100), size, { opensInto: "east", hingeAt: "west" })).toThrow(
        /door-a.*wall-south.*runs along/,
      );
      expect(() => door("door-a", w.south, mm(100), size, { opensInto: "north", hingeAt: "north" })).toThrow(
        /door-a.*wall-south.*runs across/,
      );
      const c = doorComponent("door-type", "Door");
      expect(door("door-b", w.north, mm(100), c, size, { opensInto: "south", hingeAt: "west" })).toMatchObject({
        componentId: "door-type",
        swing: { hinge: "end", side: "left" },
      });
    });

    it("window() takes a compass reveal face", () => {
      const ws = { width: m(1), height: m(1), sillHeight: mm(900) };
      expect(window("window-a", w.west, mm(100), ws, { face: "east", angle: deg(45) }).reveal).toEqual({
        face: "left",
        angle: 45,
      });
      expect(window("window-a", w.west, mm(100), ws, { face: "right", angle: deg(30) }).reveal).toEqual({
        face: "right",
        angle: 30,
      });
      expect(() => window("window-a", w.west, mm(100), ws, { face: "north", angle: deg(45) })).toThrow(
        /window-a.*wall-west.*no north face/,
      );
      expect(() => window("window-a", diagonal, mm(100), ws, { face: "east", angle: deg(45) })).toThrow(
        /window-a.*wall-d.*not axis-aligned/,
      );
    });
  });

  it("wallLength() is a wall's length in whole mm, rounded down", () => {
    expect(wallLength(wall("wall-a", pt(mm(0), mm(0)), pt(m(3), m(4)), opts))).toBe(5000);
    expect(wallLength(wall("wall-b", pt(mm(0), mm(0)), pt(mm(1000), mm(1000)), opts))).toBe(1414); // 1414.2
  });

  describe("chimney()", () => {
    it("builds a stack from its run, thickness, heights and side", () => {
      const c = chimney("chimney-end", pt(mm(0), mm(0)), pt(mm(1200), mm(0)), {
        thickness: mm(600),
        bottom: mm(-200),
        top: mm(5200),
        justification: "left",
        name: "End stack",
      });
      expect(c).toEqual({
        id: "chimney-end",
        name: "End stack",
        start: { x: 0, y: 0 },
        end: { x: 1200, y: 0 },
        thickness: 600,
        bottom: -200,
        top: 5200,
        justification: "left",
      });
      expect(Object.keys(c)).toEqual(["id", "name", "start", "end", "thickness", "bottom", "top", "justification"]);
    });

    it("omits the name when not given and keeps a bottom below the storey", () => {
      const c = chimney("chimney-rear", pt(mm(0), mm(0)), pt(mm(1200), mm(0)), {
        thickness: mm(600),
        bottom: mm(-2900),
        top: mm(5200),
        justification: "centre",
      });
      expect(c).not.toHaveProperty("name");
      expect(c.bottom).toBe(-2900);
    });

    it("adds a cap and pots when given, and no keys when not", () => {
      const capped = chimney("chimney-capped", pt(mm(0), mm(0)), pt(mm(1200), mm(0)), {
        thickness: mm(600),
        bottom: mm(0),
        top: mm(5200),
        justification: "left",
        cap: { projection: mm(75), thickness: mm(150) },
        pots: { count: 2, diameter: mm(200), height: mm(400) },
      });
      expect(capped.cap).toEqual({ projection: 75, thickness: 150 });
      expect(capped.pots).toEqual({ count: 2, diameter: 200, height: 400 });
      expect(Object.keys(capped)).toEqual([
        "id",
        "start",
        "end",
        "thickness",
        "bottom",
        "top",
        "justification",
        "cap",
        "pots",
      ]);
    });
  });

  describe("slab()", () => {
    const outline = [pt(mm(0), mm(0)), pt(m(4), mm(0)), pt(m(4), m(3)), pt(mm(0), m(3))];

    it("builds a slab on the storey floor by default, in the schema's key order", () => {
      const s = slab("slab-ground", outline, { thickness: mm(150), name: "Ground floor slab" });
      expect(s).toEqual({ id: "slab-ground", name: "Ground floor slab", outline, thickness: 150, elevationOffset: 0 });
      expect(Object.keys(s)).toEqual(["id", "name", "outline", "thickness", "elevationOffset"]);
      expect(slab("slab-a", outline, { thickness: mm(150) })).not.toHaveProperty("name");
    });

    it("records an offset and a material when given", () => {
      expect(
        slab("slab-yard", outline, { thickness: mm(150), elevationOffset: mm(-150), material: "ground" }),
      ).toMatchObject({ elevationOffset: -150, material: "ground" });
    });
  });
});
