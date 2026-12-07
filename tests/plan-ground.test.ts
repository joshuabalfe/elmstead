/** The plan's title block states the ground level and whether the storey is above it. */
import { describe, expect, it } from "vitest";
import { defineBuilding, mm, pt, wall } from "../src/backend/model/index.js";
import { renderPlan } from "../src/shared/render/plan.js";
import { BuildingModelSchema, type BuildingModel, type Storey } from "../src/shared/schema/schema.js";

const walled = (id: string, elevation: number, height: number): Storey => ({
  id: `storey-${id}`,
  name: id,
  elevation: mm(elevation),
  walls: [wall(`wall-${id}`, pt(mm(0), mm(0)), pt(mm(4000), mm(0)), { thickness: mm(200), height: mm(height) })],
  openings: [],
  slabs: [],
  rooms: [],
});

/** A basement, a ground floor and a first floor, with the ground at `groundLevel` (omitted when undefined). */
const model = (groundLevel?: number): BuildingModel =>
  BuildingModelSchema.parse(
    JSON.parse(
      JSON.stringify(
        defineBuilding({
          project: { id: "project", name: "P" },
          site: { id: "site", name: "S" },
          building: {
            id: "building",
            name: "B",
            ...(groundLevel === undefined ? {} : { groundLevel: mm(groundLevel) }),
          },
          storeys: [walled("basement", -2550, 2400), walled("ground", 0, 2900), walled("first", 3050, 2400)],
        }),
      ),
    ),
  );

const plan = (m: BuildingModel, name: string) =>
  renderPlan(
    m,
    m.storeys.find((s) => s.name === name)!,
    { ids: false },
  );

/** The title block's ground line, or undefined. */
const groundLine = (svg: string) => /<text [^>]*>(Ground level [^<]*)<\/text>/.exec(svg)?.[1];

describe("plan title block: ground level", () => {
  it("says a storey wholly above the ground is above ground", () => {
    expect(groundLine(plan(model(-600), "ground"))).toBe("Ground level -600 mm · Above ground");
    expect(groundLine(plan(model(-600), "first"))).toBe("Ground level -600 mm · Above ground");
  });

  it("says a storey that rises above the ground is partly above ground", () => {
    // The basement's walls stop at -150, above a ground at -600.
    expect(groundLine(plan(model(-600), "basement"))).toBe("Ground level -600 mm · Partly above ground");
  });

  it("says a storey that never reaches the ground is below ground", () => {
    expect(groundLine(plan(model(0), "basement"))).toBe("Ground level 0 mm · Below ground");
  });

  it("states a ground level of 0 mm when the model omits one", () => {
    for (const name of ["basement", "ground", "first"])
      expect(groundLine(plan(model(), name))).toMatch(/^Ground level 0 mm · /);
    expect(groundLine(plan(model(), "basement"))).toBe("Ground level 0 mm · Below ground");
    expect(groundLine(plan(model(), "ground"))).toBe("Ground level 0 mm · Above ground");
  });

  it("changes nothing else on the plan: two ground levels differ only in that line", () => {
    const strip = (svg: string) => svg.replace(/ *<text [^>]*>Ground level [^<]*<\/text>\n/, "");
    const a = plan(model(-600), "basement");
    const b = plan(model(-3000), "basement");
    expect(groundLine(a)).not.toBe(groundLine(b));
    expect(strip(a)).toBe(strip(b));
    expect(strip(a)).not.toContain("Ground level");
  });

  it("is deterministic", () => {
    expect(plan(model(-600), "basement")).toBe(plan(model(-600), "basement"));
  });
});
