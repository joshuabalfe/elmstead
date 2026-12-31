/**
 * The stairwell extension's rear-hall WC: the widened strip on the end-wall side of the rear hall
 * is closed off by a 100 mm partition, leaving a 1000 mm clear WC.
 */
import { describe, expect, it } from "vitest";
import rev from "../models/elmstead/revisions/stairwell-extension/index.js";
import { checkModel } from "../src/backend/checks/model.js";
import { openingOf, roomOf, wallOf } from "../src/backend/model/index.js";

describe("the stairwell extension's rear-hall WC", () => {
  it("adds a 100 mm partition closing a 1000 mm clear WC in the widened strip", () => {
    expect(checkModel(rev)).toEqual([]);
    const w = wallOf(rev, "wall-rear-hall-wc");
    expect(w.thickness).toBe(100);
    expect(w.start).toEqual({ x: 9025, y: 6075 });
    expect(w.end).toEqual({ x: 11825, y: 6075 });
    const wc = roomOf(rev, "room-wc-rear-hall");
    expect(wc.name).toBe("WC");
    const xs = wc.outline.map((p) => p.x);
    const ys = wc.outline.map((p) => p.y);
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([9025, 11825]);
    expect([Math.min(...ys), Math.max(...ys)]).toEqual([4975, 5975]); // 1000 mm clear, off the right wall
    const d = openingOf(rev, "door-wc-rear-hall");
    expect(d).toMatchObject({
      wallId: "wall-rear-hall-wc",
      offsetAlongWall: 1016, // centred on the 2800 mm wall
      width: 768,
      height: 1980,
    });
  });
});
