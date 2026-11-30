/** Derived roof-plane geometry: heights, the local frame, the profile, the volume and shared edges. */
import { describe, expect, it } from "vitest";
import {
  eavesLength,
  extrusionDirection,
  framePoint,
  roofWindowCut,
  roofWindowFootprint,
  roofWindowRect,
  topProfileOutline,
  planeFrame,
  planeTop,
  planeVolume,
  profileOutline,
  sharedEdges,
  undersideAt,
  uphillDistance,
  verticalDepth,
} from "../src/shared/geometry/roof.js";
import type { Roof, RoofPlane, RoofWindow } from "../src/shared/schema/schema.js";

const deg = Math.PI / 180;
const ridgePitch = Math.atan(3200 / 4512) / deg;

/** A plane written with plain numbers, cast to the branded schema type. */
const plane = (p: object): RoofPlane => p as RoofPlane;

const front = plane({
  id: "roof-plane-front",
  outline: [
    { x: 0, y: 0 },
    { x: 4512, y: 0 },
    { x: 4512, y: 6000 },
    { x: 0, y: 6000 },
  ],
  eaves: { start: { x: 0, y: 6000 }, end: { x: 0, y: 0 } },
  eavesHeight: 0,
  pitch: ridgePitch,
  thickness: 200,
});

describe("roof plane heights", () => {
  it("rises to the left of the eaves line, to the ridge", () => {
    expect(uphillDistance(front, { x: 4512, y: 3000 })).toBeCloseTo(4512, 9);
    expect(undersideAt(front, { x: 4512, y: 0 })).toBeCloseTo(3200, 6);
    expect(undersideAt(front, { x: 0, y: 1234 })).toBeCloseTo(0, 9);
  });

  it("drops below the eaves height on an overhang", () => {
    const overhang = plane({
      id: "roof-plane-overhang",
      outline: [
        { x: -300, y: 0 },
        { x: 2000, y: 0 },
        { x: 2000, y: 1000 },
        { x: -300, y: 1000 },
      ],
      eaves: { start: { x: 0, y: 1000 }, end: { x: 0, y: 0 } },
      eavesHeight: 2500,
      pitch: 45,
      thickness: 200,
    });
    expect(undersideAt(overhang, { x: -300, y: 500 })).toBeCloseTo(2200, 9);
  });

  it("is level and thickness-deep when flat", () => {
    const flat = plane({ ...front, pitch: 0, eavesHeight: 2700 });
    expect(undersideAt(flat, { x: 4000, y: 100 })).toBe(2700);
    expect(verticalDepth(flat)).toBe(200);
    expect(planeTop(flat)).toBe(2900);
  });

  it("rises thickness / cos(pitch) above the underside, and tops out at the ridge", () => {
    expect(verticalDepth(plane({ ...front, pitch: 60 }))).toBeCloseTo(400, 9);
    expect(planeTop(front)).toBeCloseTo(3200 + 200 / Math.cos(ridgePitch * deg), 6);
  });

  it("measures the eaves line", () => {
    expect(eavesLength(front)).toBe(6000);
    expect(eavesLength(plane({ ...front, eaves: { start: { x: 0, y: 0 }, end: { x: 0, y: 0 } } }))).toBe(0);
  });
});

describe("roof plane frame and profile", () => {
  it("lays X along the eaves, Y up the slope and Z on the upward normal", () => {
    const p = plane({ ...front, eaves: { start: { x: 0, y: 0 }, end: { x: 0, y: 6000 } }, pitch: 35 });
    const f = planeFrame(p);
    expect(f.origin).toEqual({ x: 0, y: 0, z: 0 });
    expect(f.x.x).toBeCloseTo(0, 12);
    expect(f.x.y).toBeCloseTo(1, 12);
    expect(f.x.z).toBe(0);
    // Eaves along +y, so uphill is −x: Y climbs towards −x and Z leans downhill, towards +x.
    expect(f.y.x).toBeCloseTo(-Math.cos(35 * deg), 12);
    expect(f.y.z).toBeCloseTo(Math.sin(35 * deg), 12);
    expect(f.z.x).toBeCloseTo(Math.sin(35 * deg), 12);
    expect(f.z.z).toBeCloseTo(Math.cos(35 * deg), 12);
  });

  it("stretches the outline uphill to its true slope length", () => {
    const pts = profileOutline(front);
    const slope = 4512 / Math.cos(ridgePitch * deg);
    // The outline's (4512, 0) corner is 6000 along the eaves from (0, 6000) and a full slope uphill.
    expect(pts[1]!.x).toBeCloseTo(6000, 9);
    expect(pts[1]!.y).toBeCloseTo(slope, 6);
    expect(pts[3]!.x).toBeCloseTo(0, 9);
    expect(pts[3]!.y).toBeCloseTo(0, 9);
  });

  it("extrudes along global +Z, expressed in the frame", () => {
    const d = extrusionDirection(plane({ ...front, pitch: 35 }));
    expect(d.x).toBe(0);
    expect(d.y).toBeCloseTo(Math.sin(35 * deg), 12);
    expect(d.z).toBeCloseTo(Math.cos(35 * deg), 12);
  });

  it("has plan area × thickness / cos(pitch) volume", () => {
    // 4512 × 6000 × 200 mm at the ridge pitch: about 6.64 m³.
    expect(planeVolume(front) / 1e9).toBeCloseTo((27.072 * 0.2) / Math.cos(ridgePitch * deg), 9);
    expect(planeVolume(front) / 1e9).toBeCloseTo(6.64, 2);
  });
});

describe("shared edges", () => {
  const rear = plane({
    ...front,
    id: "roof-plane-rear",
    outline: [
      { x: 4512, y: 6000 },
      { x: 4512, y: 0 },
      { x: 9025, y: 0 },
      { x: 9025, y: 6000 },
    ],
    eaves: { start: { x: 9025, y: 0 }, end: { x: 9025, y: 6000 } },
  });

  it("finds the ridge whichever way round each outline runs it", () => {
    const roof = { id: "roof-a", planes: [front, rear] } as Roof;
    const shared = sharedEdges(roof);
    expect(shared).toHaveLength(1);
    expect(shared[0]!.earlier.id).toBe("roof-plane-front");
    expect(shared[0]!.later.id).toBe("roof-plane-rear");
    expect([shared[0]!.a, shared[0]!.b]).toEqual([
      { x: 4512, y: 6000 },
      { x: 4512, y: 0 },
    ]);
  });

  it("ignores edges that only partly overlap", () => {
    const short = plane({
      ...rear,
      outline: [
        { x: 4512, y: 3000 },
        { x: 4512, y: 0 },
        { x: 9025, y: 0 },
        { x: 9025, y: 3000 },
      ],
    });
    expect(sharedEdges({ id: "roof-a", planes: [front, short] } as Roof)).toEqual([]);
  });
});

describe("roof windows in their plane", () => {
  /** A plane rising to +x from eaves along −y, so the frame's X runs along −y. */
  const slope = plane({
    id: "roof-plane-slope",
    outline: [
      { x: 0, y: 0 },
      { x: 3000, y: 0 },
      { x: 3000, y: 4000 },
      { x: 0, y: 4000 },
    ],
    eaves: { start: { x: 0, y: 4000 }, end: { x: 0, y: 0 } },
    eavesHeight: 2500,
    pitch: 45,
    thickness: 200,
  });
  const roofWindow = (over: object = {}): RoofWindow =>
    ({
      kind: "roofWindow",
      id: "roof-window-a",
      roofPlaneId: slope.id,
      offsetAlongEaves: 500,
      offsetUpSlope: 1000,
      width: 780,
      height: 1000,
      ...over,
    }) as RoofWindow;

  it("keeps its rectangle on the slope, as stored", () => {
    expect(roofWindowRect(roofWindow())).toEqual({ x0: 500, x1: 1280, y0: 1000, y1: 2000 });
  });

  it("sits up a 45° slope at the derived height, with a shortened plan footprint", () => {
    const bottom = framePoint(slope, 500, 1000);
    expect(bottom.z).toBeCloseTo(2500 + 1000 * Math.sin(45 * deg), 9);
    const [a, , , d] = roofWindowFootprint(slope, roofWindow());
    // Up the slope is +x in plan; along the eaves is −y.
    expect(d!.x - a!.x).toBeCloseTo(1000 * Math.cos(45 * deg), 9);
    expect(d!.x - a!.x).toBeCloseTo(707, 0);
    expect(a!.y).toBeCloseTo(4000 - 500, 9);
  });

  it("lies flat on a flat roof, its footprint its own size", () => {
    const flat = plane({ ...slope, pitch: 0, eavesHeight: 2700 });
    const [a, b, c] = roofWindowFootprint(flat, roofWindow());
    expect(Math.hypot(b!.x - a!.x, b!.y - a!.y)).toBeCloseTo(780, 9);
    expect(Math.hypot(c!.x - b!.x, c!.y - b!.y)).toBeCloseTo(1000, 9);
    expect(framePoint(flat, 500, 1000).z).toBe(2700);
  });

  it("follows the normal off the underside", () => {
    const q = framePoint(slope, 0, 0, 200);
    expect(q.x).toBeCloseTo(-200 * Math.sin(45 * deg), 9);
    expect(q.z).toBeCloseTo(2500 + 200 * Math.cos(45 * deg), 9);
  });

  it("moves the top surface's profile up the slope by thickness × tan(pitch)", () => {
    const top = topProfileOutline(slope);
    expect(top[0]!.y).toBeCloseTo(200, 9);
    expect(top[1]!.y).toBeCloseTo(3000 / Math.cos(45 * deg) + 200, 9);
  });

  it("cuts width × height × thickness", () => {
    expect(roofWindowCut(slope, roofWindow({ width: 780, height: 980 })) / 1e9).toBeCloseTo(0.15288, 9);
  });
});
