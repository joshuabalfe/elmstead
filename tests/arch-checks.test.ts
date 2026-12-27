import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import { checkOpenings } from "../src/backend/checks/model.js";
import { mm, pt, wall as makeWall, window as makeWindow, windowComponent } from "../src/backend/model/index.js";
import {
  BuildingModelSchema,
  type BuildingModel,
  type Window,
  type WindowComponent,
} from "../src/shared/schema/schema.js";

const base = (): BuildingModel => BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));

/** A 4 m gable wall: 1200 mm at the eaves, rising to a 3000 mm peak at the centre. */
const gableWall = () =>
  makeWall("wall-gable", pt(mm(0), mm(0)), pt(mm(4000), mm(0)), {
    thickness: mm(200),
    profile: [
      { along: mm(0), up: mm(1200) },
      { along: mm(2000), up: mm(3000) },
      { along: mm(4000), up: mm(1200) },
    ],
  });

/** A model with just the gable wall and one arched window centred under the peak. */
function withArched(
  size: { width: number; height: number; sillHeight: number; rise: number },
  design?: WindowComponent,
): { m: BuildingModel; win: Window } {
  const m = base();
  const w = gableWall();
  const win = makeWindow("win-arch", w, mm(1400), design ?? windowComponent("wt", "W"), {
    width: mm(size.width),
    height: mm(size.height),
    sillHeight: mm(size.sillHeight),
    arch: { rise: mm(size.rise) },
  });
  m.storeys[0]!.walls = [w];
  m.storeys[0]!.openings = [win];
  m.components = { doors: m.components?.doors ?? [], windows: [design ?? windowComponent("wt", "W")] };
  return { m, win };
}

describe("arched opening checks", () => {
  it("fits under a gable peak by its arc, though its bounding box corners would be above the rake", () => {
    // Apex 2700 at the centre (wall 3000); springing 2100 at the edges (wall ~2460). Box top 2700 > 2460.
    const { m } = withArched({ width: 1200, height: 1800, sillHeight: 900, rise: 600 });
    expect(checkOpenings(m)).toEqual([]);
  });

  it("reports an arched window whose arc rises above the wall top", () => {
    const { m } = withArched({ width: 1200, height: 1800, sillHeight: 1500, rise: 600 });
    const issues = checkOpenings(m);
    expect(issues.some((i) => i.id === "win-arch" && /above the wall top/.test(i.message))).toBe(true);
  });

  it("reports a rise too shallow to clear the head frame", () => {
    const { m } = withArched({ width: 1200, height: 1800, sillHeight: 900, rise: 30 });
    const issues = checkOpenings(m);
    expect(issues.some((i) => i.id === "win-arch" && /does not clear its .* frame/.test(i.message))).toBe(true);
  });

  it("reports a springing below the plan cut", () => {
    const { m } = withArched({ width: 1200, height: 1000, sillHeight: 0, rise: 400 });
    const issues = checkOpenings(m);
    expect(issues.some((i) => i.id === "win-arch" && /below the plan cut/.test(i.message))).toBe(true);
  });

  it("reports a top-row pane clipped away under a semicircle", () => {
    // Narrow outer columns: the outermost top pane sits wholly above the arc near the jamb.
    const design = windowComponent("wt-grid", "Grid", {
      glazing: { columns: [1, 8, 8, 8, 1], rows: [1, 1, 1, 1, 1, 1, 1, 1], barWidth: mm(20) },
    });
    const { m } = withArched({ width: 1000, height: 1000, sillHeight: 900, rise: 500 }, design);
    const issues = checkOpenings(m);
    expect(issues.some((i) => i.id === "win-arch" && /no glass in a top-row pane/.test(i.message))).toBe(true);
  });
});
