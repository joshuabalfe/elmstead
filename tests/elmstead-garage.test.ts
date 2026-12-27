/**
 * The garage revision (elm-90), "Garage - Flat Roof": a flat-roofed garage over the paving at the
 * garden's far end, its roller shutter onto the side street. Pins the owner's decisions (the
 * shutter's size, centring and floor level, the sheds, gate and paving gone) and that the base is
 * otherwise untouched.
 */
import { describe, expect, it } from "vitest";
import base from "../models/elmstead/index.js";
import rev from "../models/elmstead/revisions/garage-flat-roof.js";
import { gardenTop, streetFloor } from "../models/elmstead/shared.js";
import { checkModel } from "../src/backend/checks/model.js";
import { doorDivision } from "../src/shared/geometry/door.js";
import { wallLength } from "../src/shared/geometry/wall.js";
import { doorOf, slabOf, storeyOf, wallOf } from "../src/backend/model/index.js";

const garden = storeyOf(rev, "storey-garden");
const has = (id: string) =>
  [...garden.walls, ...garden.openings, ...garden.slabs, ...(garden.roofs ?? [])].some((e) => e.id === id);

describe("elmstead@garage-flat-roof", () => {
  it("passes the model checks", () => {
    expect(checkModel(rev).filter((i) => i.level === "ERROR")).toEqual([]);
  });

  it("has a 3.0 × 2.2 m roller shutter centred in the street wall, standing at street level", () => {
    const d = doorOf(rev, "door-garage");
    const w = wallOf(rev, d.wallId);
    expect(d).toMatchObject({ rolling: true, width: 3000, height: 2200, wallId: "wall-garage-street" });
    expect(Math.abs(d.offsetAlongWall + d.width / 2 - wallLength(w) / 2)).toBeLessThanOrEqual(1);
    expect(gardenTop + d.sillHeight).toBe(streetFloor.elevation);
    expect(d.swing).toBeUndefined();
    const design = rev.components!.doors.find((c) => c.id === d.componentId)!;
    expect(design.glazing).toBeUndefined();
    expect(doorDivision(d, design).members.length).toBe(21); // the slatted curtain
  });

  it("lays the garage floor at street level, between the walls", () => {
    const floor = slabOf(rev, "slab-garage-floor");
    expect(gardenTop + (floor.elevationOffset ?? 0)).toBe(streetFloor.elevation);
    expect(floor.thickness).toBe(floor.elevationOffset);
    const room = garden.rooms.find((r) => r.id === "room-garage")!;
    expect(floor.outline).toEqual(room.outline);
  });

  it("stands the garage walls 2.6 m above its floor, with the roof on top", () => {
    for (const id of ["wall-garage-street", "wall-garage-party", "wall-garage-front", "wall-garden-rear-boundary"]) {
      expect(gardenTop + wallOf(rev, id).height!).toBe(streetFloor.elevation + 2600);
    }
    const plane = garden.roofs!.find((r) => r.id === "roof-garage")!.planes[0]!;
    expect(plane.eavesHeight).toBe(wallOf(rev, "wall-garage-street").height);
  });

  it("removes the sheds, the gate and the paving, and shortens the boundary and fence to the garage", () => {
    for (const id of [
      "wall-garden-shed-1-back",
      "wall-garden-shed-2-north",
      "roof-garden-shed-1",
      "roof-garden-shed-2",
      "gate-garden",
      "slab-rear-garden-paving",
    ])
      expect(has(id)).toBe(false);
    const paving = slabOf(base, "slab-rear-garden-paving");
    expect(wallOf(rev, "wall-garden-boundary").end).toEqual(paving.outline[0]);
    expect(wallOf(rev, "wall-garden-boundary").start).toEqual(wallOf(base, "wall-garden-boundary").start);
    expect(wallOf(rev, "wall-garden-party-fence").end).toEqual(paving.outline[3]);
  });

  it("leaves the rest of the base untouched", () => {
    expect(rev.storeys.map((s) => s.id)).toEqual(base.storeys.map((s) => s.id));
    expect(storeyOf(rev, "storey-ground")).toEqual(storeyOf(base, "storey-ground"));
    expect(slabOf(rev, "slab-rear-garden")).toEqual(slabOf(base, "slab-rear-garden"));
  });
});
