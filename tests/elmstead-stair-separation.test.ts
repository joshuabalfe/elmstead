/**
 * The stair separation removal revision takes the spine walls out. Under the main stair's lower
 * flight that leaves a triangular void on the open side; a short spandrel wall with a tapered top
 * fills it beneath the flight, from the foot of the flight to the basement stair's foot, following
 * the stair soffit.
 */
import { describe, expect, it } from "vitest";
import base from "../models/elmstead/index.js";
import rev from "../models/elmstead/revisions/remove-stair-separation.js";
import { stairBottomX } from "../models/elmstead/rear-hall/layout.js";
import { checkModel } from "../src/backend/checks/model.js";
import { face, storeyOf, wallOf } from "../src/backend/model/index.js";
import { flightProfile, stairLevels } from "../src/shared/geometry/stair.js";
import { wallSideProfile, wallTopAt } from "../src/shared/geometry/wall.js";

describe("the stair separation removal's under-stair spandrel wall", () => {
  it("fills the triangle beneath the main lower flight, inside its footprint", () => {
    expect(checkModel(rev)).toEqual([]);
    expect(() => wallOf(base, "wall-stair-spandrel")).toThrow();
    expect(() => wallOf(rev, "wall-stair-spine")).toThrow();

    const spine = wallOf(base, "wall-stair-spine");
    const w = wallOf(rev, "wall-stair-spandrel");
    expect(w.start).toEqual({ x: spine.start.x, y: 7165 });
    expect(w.end).toEqual({ x: spine.end.x, y: 7165 });
    expect(w.thickness).toBe(spine.thickness);
    expect(w.justification).toBe(spine.justification);
    expect(w.end.x).toBe(stairBottomX); // stops at the basement stair's foot, clear of its well
    expect(w.profile).toEqual([
      { along: 0, up: 0 },
      { along: 2250, up: 1150 },
    ]);
    expect(wallSideProfile(w)).toEqual([
      { x: 0, y: 0 },
      { x: 2250, y: 0 },
      { x: 2250, y: 1150 },
    ]);
    // The body sits north of the line, beneath the 910 mm wide flight, not out in the hall.
    expect(face(w, "south")).toBe(7165);
    expect(face(w, "north")).toBe(7340);
  });

  it("tapers its top along the main lower flight's soffit and sits flush with the flight's open side", () => {
    const w = wallOf(rev, "wall-stair-spandrel");
    const ground = storeyOf(rev, "storey-ground");
    const half = storeyOf(rev, "storey-main-half-landing");
    const stair = ground.stairs!.find((s) => s.id === "stair-main-lower")!;
    const levels = stairLevels(stair, half.elevation - ground.elevation);
    const level = levels.segments[0]!;
    if (level.kind !== "flight") throw new Error("the main lower stair does not start with a flight");
    const profile = flightProfile(level.segment, level.going, levels.riser);
    const run = profile[0]!.x;
    const soffitTop = profile[0]!.y; // the soffit runs straight from (0, 0) to (run, soffitTop)
    const soffitAt = (along: number) => (soffitTop * along) / run;

    for (const along of [0, 750, 1500, 2250]) {
      const top = wallTopAt(w, along);
      expect(top).toBeLessThanOrEqual(soffitAt(along));
      expect(soffitAt(along) - top).toBeLessThan(1); // within a millimetre of the soffit
    }
    // The wall's south face is the flight's open edge, so the body lies beneath the staircase.
    const flightSouth = level.segment.start.y - level.segment.width / 2;
    const flightNorth = level.segment.start.y + level.segment.width / 2;
    expect(face(w, "south")).toBe(flightSouth);
    expect(face(w, "north")).toBeLessThan(flightNorth);
  });
});
