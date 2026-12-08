/** The model API's roof slope maths. */
import { describe, expect, it } from "vitest";
import {
  deg,
  mm,
  pitchFrom,
  pt,
  riseOver,
  roofPlane,
  runFor,
  slopeLength,
  topAt,
  undersideAt,
} from "../src/backend/model/index.js";

describe("roof slope maths", () => {
  it("gives the pitch of a rise over a run, in degrees", () => {
    expect(pitchFrom(mm(1000), mm(1000))).toBeCloseTo(45, 12);
    expect(pitchFrom(1, Math.sqrt(3))).toBeCloseTo(30, 12);
  });

  it("gives the slope length, the rise and the run, exactly", () => {
    expect(slopeLength(mm(3000), deg(60))).toBeCloseTo(6000, 9);
    expect(riseOver(mm(1000), deg(45))).toBeCloseTo(1000, 9);
    expect(runFor(mm(1000), deg(45))).toBeCloseTo(1000, 9);
    expect(runFor(riseOver(1234.5, deg(35)), deg(35))).toBeCloseTo(1234.5, 9);
  });

  it("is written as the models wrote it, so their floats are unchanged", () => {
    const p = 37.123;
    expect(slopeLength(1234, p)).toBe(1234 / Math.cos((p * Math.PI) / 180));
    expect(riseOver(1234, p)).toBe(1234 * Math.tan((p * Math.PI) / 180));
    expect(runFor(1234, p)).toBe(1234 / Math.tan((p * Math.PI) / 180));
    expect(pitchFrom(1234, 2345)).toBe((Math.atan(1234 / 2345) * 180) / Math.PI);
  });

  it("gives a plane's underside and top at a plan point, rounded down to the mm", () => {
    // Eaves along y = 0 running east, so the plane rises to the north.
    const plane = roofPlane("roof-a", [pt(mm(0), mm(0)), pt(mm(4000), mm(0)), pt(mm(4000), mm(3000))], {
      eaves: { start: pt(mm(0), mm(0)), end: pt(mm(4000), mm(0)) },
      eavesHeight: mm(2000),
      pitch: deg(30),
      thickness: mm(100),
    });
    expect(undersideAt(plane, pt(mm(500), mm(1000)))).toBe(2577); // 2577.35: rounded down
    expect(topAt(plane, pt(mm(500), mm(1000)))).toBe(2692); // and 115.47 more, to the top
  });

  it("gives a whole-mm height exactly, not 1 mm low from float noise", () => {
    // The gable in docs/modelling.md: a pitch derived from a 3200 rise over a 4500 run meets the
    // ridge at 3200, though the float sum falls a hair short of it.
    const gable = (rise: number, run: number) =>
      roofPlane("roof-g", [pt(mm(0), mm(0)), pt(mm(run), mm(0)), pt(mm(run), mm(6000)), pt(mm(0), mm(6000))], {
        eaves: { start: pt(mm(0), mm(6000)), end: pt(mm(0), mm(0)) },
        eavesHeight: mm(0),
        pitch: pitchFrom(mm(rise), mm(run)),
        thickness: mm(200),
      });
    for (const [rise, run] of [
      [3200, 4500],
      [100, 500],
      [100, 2000],
    ] as const)
      expect(undersideAt(gable(rise, run), pt(mm(run), mm(3000))), `${rise} over ${run}`).toBe(rise);
    // And the top: at 60° a 100 mm plane is 200 mm deep, though 100 / cos(60°) is 199.99999999999994.
    const steep = roofPlane("roof-s", [pt(mm(0), mm(0)), pt(mm(4000), mm(0)), pt(mm(4000), mm(3000))], {
      eaves: { start: pt(mm(0), mm(0)), end: pt(mm(4000), mm(0)) },
      eavesHeight: mm(0),
      pitch: deg(60),
      thickness: mm(100),
    });
    expect(topAt(steep, pt(mm(1000), mm(0)))).toBe(200);
  });
});
