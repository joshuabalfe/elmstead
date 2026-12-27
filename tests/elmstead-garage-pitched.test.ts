/**
 * The pitched-roof garage (elm-92), "Garage - Pitched Roof", nested on Garage - Simple: an
 * asymmetric roof, steep from a parapet over the roller door to a ridge a quarter of the way
 * across, then shallow to the party wall, 2.2 m over the garage floor at its low edge. Pins the owner's decisions and that nothing else of
 * the parent changes.
 */
import { describe, expect, it } from "vitest";
import parent from "../models/elmstead/revisions/garage-simple/index.js";
import rev from "../models/elmstead/revisions/garage-simple/revisions/pitched-roof.js";
import { checkModel } from "../src/backend/checks/model.js";
import { doorBodyDepth, doorLeafAcross } from "../src/shared/geometry/door.js";
import { topAt, undersideAt } from "../src/shared/geometry/roof.js";
import { doorOf, storeyOf, wallOf } from "../src/backend/model/index.js";
import type { RoofPlane, Wall } from "../src/shared/schema/schema.js";

const roofOf = (model: typeof rev) => storeyOf(model, "storey-garden").roofs!.find((r) => r.id === "roof-garage")!;
const [steep, shallow] = roofOf(rev).planes as [RoofPlane, RoofPlane];
/** The roof's underside at a plan point: the lower slope there. */
const underside = (x: number, y: number) => Math.min(undersideAt(steep, { x, y }), undersideAt(shallow, { x, y }));

describe("elmstead@garage-simple@pitched-roof", () => {
  it("passes the model checks", () => {
    expect(checkModel(rev).filter((i) => i.level === "ERROR")).toEqual([]);
  });

  it("rises 30° from the gutter to a ridge a quarter of the way across, then falls 15° to the party wall (owner)", () => {
    expect(roofOf(rev).planes.map((p) => [p.id, p.pitch])).toEqual([
      ["roof-garage-steep", 30],
      ["roof-garage-shallow", 15],
    ]);
    const street = wallOf(rev, "wall-garage-street");
    const party = wallOf(rev, "wall-garage-party");
    const midX = (street.start.x + street.end.x) / 2;
    const streetY = (street.start.y + street.end.y) / 2;
    // The ridge is the planes' shared edge; at the middle of the garage, a quarter of the way across.
    const [near, far] = [shallow.outline[0]!, shallow.outline[1]!];
    expect(steep.outline).toEqual(expect.arrayContaining([near, far]));
    const ridgeMidY = (near.y + far.y) / 2;
    expect(Math.abs((ridgeMidY - streetY) / (party.start.y - streetY) - 0.25)).toBeLessThan(0.005);
    expect(
      Math.abs(undersideAt(steep, { x: midX, y: ridgeMidY }) - undersideAt(shallow, { x: midX, y: ridgeMidY })),
    ).toBeLessThan(1);
  });

  it("brings the roof's lowest point, at the party wall, to 2.2 m clear above the garage floor (owner)", () => {
    const floor = storeyOf(rev, "storey-garden").slabs.find((s) => s.id === "slab-garage-floor")!;
    const party = wallOf(rev, "wall-garage-party");
    // The underside is lowest along the party line, the shallow slope's eaves.
    for (const p of [...steep.outline, ...shallow.outline])
      expect(underside(p.x, p.y)).toBeGreaterThanOrEqual(shallow.eavesHeight);
    expect(shallow.eavesHeight - (floor.elevationOffset ?? 0)).toBe(2200);
    expect(party.height).toBe(shallow.eavesHeight); // the wall meets the underside
  });

  it("stands the parapet 450 mm over the roof's top surface along the gutter, above the roller door (owner)", () => {
    const street = wallOf(rev, "wall-garage-street");
    const [gNear, gFar] = [steep.eaves.start, steep.eaves.end];
    for (const g of [gNear, gFar]) expect(street.height! - topAt(steep, g)).toBeGreaterThanOrEqual(450);
    expect(street.height! - Math.max(topAt(steep, gNear), topAt(steep, gFar))).toBeLessThan(451);
    const door = doorOf(rev, "door-garage");
    expect(door.wallId).toBe(street.id);
    // The gutter, the roof's lowest point inside the parapet, clears the shutter's head.
    expect(steep.eavesHeight).toBeGreaterThan(door.sillHeight + door.height);
  });

  it("thickens the street wall to 450 mm to carry the parapet, its outer face still on the boundary (owner)", () => {
    const before = wallOf(parent, "wall-garage-street");
    const after = wallOf(rev, "wall-garage-street");
    expect(after.thickness).toBe(450);
    expect([after.start, after.end, after.justification]).toEqual([before.start, before.end, before.justification]);
    // The gutter, the room and the floor all start on its inner face.
    const run = Math.hypot(after.end.x - after.start.x, after.end.y - after.start.y);
    const innerY = (x: number) =>
      after.start.y +
      ((after.end.y - after.start.y) * (x - after.start.x)) / (after.end.x - after.start.x) +
      (450 * run) / (after.end.x - after.start.x);
    const room = storeyOf(rev, "storey-garden").rooms.find((r) => r.id === "room-garage")!;
    const floor = storeyOf(rev, "storey-garden").slabs.find((s) => s.id === "slab-garage-floor")!;
    for (const p of [steep.eaves.start, steep.eaves.end, room.outline[0]!, room.outline[1]!])
      expect(Math.abs(p.y - innerY(p.x))).toBeLessThanOrEqual(0.5);
    expect(floor.outline).toEqual(room.outline);
  });

  it("recesses the roller door to the street wall's inner face, the full depth a reveal from the street (owner)", () => {
    const door = doorOf(rev, "door-garage");
    const wall = wallOf(rev, door.wallId);
    expect(door.leafAt).toEqual({ face: "left" });
    // The street wall's body lies to its left, inside the garage, so the left face is the inner one.
    expect(wall.justification).toBe("left");
    // Its design has a frame (the guides), so the body is 70 mm deep.
    expect(doorLeafAcross(wall, door, true)).toBe(wall.thickness - doorBodyDepth(true) / 2);
  });

  it("raises the front and rear walls into gables that never stand above the roof, at either face", () => {
    for (const id of ["wall-garage-front", "wall-garden-rear-boundary"]) {
      const w: Wall = wallOf(rev, id);
      const faces =
        w.justification === "right" ? [w.start.x, w.start.x + w.thickness] : [w.start.x - w.thickness, w.start.x];
      const profile = w.profile!;
      const length = w.end.y - w.start.y;
      expect(profile[0]!.along).toBe(0);
      expect(profile[profile.length - 1]!.along).toBe(length);
      // Sample every 50 mm along the straight top between profile points.
      for (let along = 0; along <= length; along += 50) {
        const i = profile.findIndex((p) => p.along >= along);
        const [a, b] = i === 0 ? [profile[0]!, profile[0]!] : [profile[i - 1]!, profile[i]!];
        const up = a.along === b.along ? a.up : a.up + ((b.up - a.up) * (along - a.along)) / (b.along - a.along);
        for (const x of faces) expect(up).toBeLessThanOrEqual(underside(x, w.start.y + along) + 1e-6);
      }
      // A gable: its top peaks at the ridge, well above both ends.
      const peak = Math.max(...profile.map((p) => p.up));
      expect(peak - profile[profile.length - 1]!.up).toBeGreaterThan(1000);
    }
  });

  it("changes only the roof, the walls under it and the garage floor and room behind the thicker wall", () => {
    const ids = (m: typeof rev) => {
      const g = storeyOf(m, "storey-garden");
      return [...g.walls, ...g.openings, ...g.slabs, ...g.rooms, ...(g.stairs ?? []), ...(g.roofs ?? [])]
        .map((e) => e.id)
        .sort();
    };
    expect(ids(rev)).toEqual(ids(parent));
    expect(doorOf(rev, "door-garage-garden")).toEqual(doorOf(parent, "door-garage-garden"));
    expect({ ...doorOf(rev, "door-garage"), leafAt: undefined }).toEqual({
      ...doorOf(parent, "door-garage"),
      leafAt: undefined,
    });
    for (const s of parent.storeys.filter((s) => s.id !== "storey-garden")) expect(storeyOf(rev, s.id)).toEqual(s);
  });
});
