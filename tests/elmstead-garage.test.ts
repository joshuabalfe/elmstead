/**
 * The garage revision (elm-90), "Garage - Simple": a flat-roofed garage over the paving at the
 * garden's far end, its roller shutter onto the side street. Pins the owner's decisions (the
 * shutter's size, centring and floor level, the sheds, gate and paving gone) and that the base is
 * otherwise untouched.
 */
import { describe, expect, it } from "vitest";
import base from "../models/elmstead/index.js";
import rev from "../models/elmstead/revisions/garage-simple/index.js";
import sevenoaks from "../models/elmstead/context/02-Sevenoaks/index.js";
import { gardenTop, streetFloor } from "../models/elmstead/shared.js";
import { checkModel } from "../src/backend/checks/model.js";
import { doorDivision } from "../src/shared/geometry/door.js";
import { wallLength } from "../src/shared/geometry/wall.js";
import { doorOf, slabOf, storeyOf, wallOf } from "../src/backend/model/index.js";

const garden = storeyOf(rev, "storey-garden");
const has = (id: string) =>
  [...garden.walls, ...garden.openings, ...garden.slabs, ...(garden.roofs ?? [])].some((e) => e.id === id);

describe("elmstead@garage-simple", () => {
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

  it("puts the garden door at the party end, its steps on the lawn right beside the party border (owner)", () => {
    const border = slabOf(base, "slab-rear-garden-border");
    const front = wallOf(rev, "wall-garage-front");
    const edgeY = Math.min(...border.outline.filter((p) => p.x === front.start.x).map((p) => p.y));
    const flight = garden.stairs!.find((s) => s.id === "stair-garage-garden")!.segments[0]!;
    if (flight.kind !== "flight") throw new Error("expected a flight");
    expect(flight.end.x).toBe(front.start.x); // the steps climb to the front wall
    expect(flight.end.y + flight.width / 2).toBe(edgeY); // their party-side edge on the border's
    const d = doorOf(rev, "door-garage-garden");
    expect(front.start.y + d.offsetAlongWall + d.width / 2).toBe(flight.end.y); // the door centred on them
    // A pier of wall is left between the door and the party wall's inner face.
    expect(
      front.end.y - wallOf(rev, "wall-garage-party").thickness - (front.start.y + d.offsetAlongWall + d.width),
    ).toBe(350);
  });

  it("keeps the front wall's body inside the plot, behind the tapered street boundary (review)", () => {
    const front = wallOf(rev, "wall-garage-front");
    const street = wallOf(rev, "wall-garage-street");
    const slope = (street.end.y - street.start.y) / (street.end.x - street.start.x);
    const boundaryY = (x: number) => street.start.y + slope * (x - street.start.x);
    // The body runs from the line (x) to the inner face (x + thickness); its start end is square.
    for (const x of [front.start.x, front.start.x + front.thickness]) {
      expect(front.start.y).toBeGreaterThanOrEqual(boundaryY(x));
    }
  });

  it("lays the garage floor at street level, between the walls", () => {
    const floor = slabOf(rev, "slab-garage-floor");
    expect(gardenTop + (floor.elevationOffset ?? 0)).toBe(streetFloor.elevation);
    expect(floor.thickness).toBe(floor.elevationOffset);
    const room = garden.rooms.find((r) => r.id === "room-garage")!;
    expect(floor.outline).toEqual(room.outline);
  });

  it("falls the roof 1:40 from the street side to the party edge, level there with No 2's rear wall top", () => {
    const plane = garden.roofs!.find((r) => r.id === "roof-garage")!.planes[0]!;
    const no2 = wallOf(sevenoaks, "wall-sevenoaks-garden-rear-boundary").height!;
    expect(plane.eavesHeight + plane.thickness).toBe(no2); // the roof's top at its low edge
    expect(Math.tan((plane.pitch * Math.PI) / 180)).toBeCloseTo(1 / 40, 6);
    // The eaves run along the party line, so the plane rises towards the street.
    expect(plane.eaves.start.y).toBe(8425);
    expect(plane.eaves.end.y).toBe(8425);
    expect(wallOf(rev, "wall-garage-party").height).toBe(plane.eavesHeight);
    // Front and rear walls fall towards the party side under the roof.
    for (const id of ["wall-garage-front", "wall-garden-rear-boundary"]) {
      const [a, b] = wallOf(rev, id).profile!;
      expect(a!.up).toBeGreaterThan(b!.up);
      expect(b!.up).toBe(plane.eavesHeight);
    }
    // The street wall sits under the roof at both ends of its inner face (review: not just the
    // far end), and above the shutter's head.
    const streetWall = wallOf(rev, "wall-garage-street");
    const street = streetWall.height!;
    const slope = Math.tan((plane.pitch * Math.PI) / 180);
    const run = Math.hypot(streetWall.end.x - streetWall.start.x, streetWall.end.y - streetWall.start.y);
    const inward = (streetWall.thickness * run) / (streetWall.end.x - streetWall.start.x); // square to the taper
    for (const end of [streetWall.start, streetWall.end]) {
      const underside = plane.eavesHeight + (plane.eaves.start.y - (end.y + inward)) * slope;
      expect(street).toBeLessThanOrEqual(Math.ceil(underside));
    }
    expect(street).toBeGreaterThan(plane.eavesHeight);
    const d = doorOf(rev, "door-garage");
    expect(street).toBeGreaterThan(d.sillHeight + d.height);
  });

  it("never lifts a wall top above the roof's exact underside, at either face (review)", () => {
    const plane = garden.roofs!.find((r) => r.id === "roof-garage")!.planes[0]!;
    const slope = Math.tan((plane.pitch * Math.PI) / 180);
    const underside = (y: number) => plane.eavesHeight + (plane.eaves.start.y - y) * slope;
    // Front and rear walls run along y: their tops slope; across their thickness the roof is level.
    for (const id of ["wall-garage-front", "wall-garden-rear-boundary"]) {
      const w = wallOf(rev, id);
      const len = w.end.y - w.start.y;
      for (const p of w.profile!)
        expect(p.up).toBeLessThanOrEqual(underside(w.start.y + (p.along * len) / Math.abs(len)));
    }
    // The party wall is level: its top against the lowest underside over it, at the party line.
    expect(wallOf(rev, "wall-garage-party").height!).toBeLessThanOrEqual(underside(8425));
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
