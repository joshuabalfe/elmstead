/**
 * Per-row glazing columns (elm-85): a row can carry its own column ratios, so a leaded transom
 * of small panes sits over big plate panes in one window. Without the field, or with a uniform
 * one, the division is the legacy single grid rect-for-rect.
 */
import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import { checkComponents } from "../src/backend/checks/components.js";
import { writeIfc } from "../src/backend/ifc/writer.js";
import { windowDivision } from "../src/shared/geometry/window.js";
import { mm } from "../src/backend/model/index.js";
import { BuildingModelSchema, GlazingSchema, type Glazing } from "../src/shared/schema/schema.js";

const win = { width: mm(2500), height: mm(2100) }; // inner 2400 × 2000 inside the default 50 frame
const base: Glazing = { columns: [1, 2, 1], rows: [1, 1], barWidth: mm(60) };
const twelve = Array.from({ length: 12 }, () => 1);

/** The cottage with its first window component given a glazing design. */
function glazed(glazing: Glazing) {
  const m = BuildingModelSchema.parse(JSON.parse(JSON.stringify(cottage)));
  m.components!.windows[0]!.glazing = glazing;
  return m;
}

describe("rowColumns", () => {
  it("divides each row by its own columns, verticals spanning only their own row", () => {
    const glazing: Glazing = {
      ...base,
      rowColumns: [
        [1, 2, 1],
        [1, 1, 1, 1],
      ],
    };
    const { panes, bars, frame } = windowDivision(win, { glazing });
    // Two rows of 970 (2000 − 60), bottom 1:2:1 of 2280, top four equal of 2220.
    expect(panes).toHaveLength(7);
    const bottom = panes.filter((p) => p.z === 50);
    const top = panes.filter((p) => p.z === 1080);
    expect(bottom.map((p) => p.w)).toEqual([570, 1140, 570]);
    expect(bottom.every((p) => p.h === 970)).toBe(true);
    expect(top.map((p) => p.w)).toEqual([555, 555, 555, 555]);
    expect(top.every((p) => p.h === 970)).toBe(true);
    // Verticals: two in the bottom row, three in the top, each only its row's height.
    const verticals = bars.filter((b) => b.w === 60 && b.h === 970);
    expect(verticals).toHaveLength(5);
    expect(verticals.filter((b) => b.z === 50).map((b) => b.x)).toEqual([620, 1820]);
    expect(verticals.filter((b) => b.z === 1080).map((b) => b.x)).toEqual([605, 1220, 1835]);
    expect(bars.filter((b) => b.h === 2000)).toHaveLength(0); // no full-height verticals
    // The boundary band is segmented by the lower row's columns, each segment but the last
    // widened by the bar width to cover the crossing squares: together they span the inner width.
    const band = bars.filter((b) => b.h === 60);
    expect(band.map((b) => [b.x, b.z, b.w])).toEqual([
      [50, 1020, 630],
      [680, 1020, 1200],
      [1880, 1020, 570],
    ]);
    // Nothing overlaps, nothing sticks out: the pieces tile the opening exactly.
    expect([...frame, ...panes, ...bars].reduce((a, r) => a + r.w * r.h, 0)).toBe(2500 * 2100);
  });

  it("with a uniform rowColumns divides rect-for-rect as without the field", () => {
    const uniform: Glazing = {
      ...base,
      rowColumns: [
        [1, 2, 1],
        [1, 2, 1],
      ],
    };
    expect(windowDivision(win, { glazing: uniform })).toEqual(windowDivision(win, { glazing: base }));
    // Uniform but different from `columns`: still one grid, the rows' own.
    const fours: Glazing = {
      ...base,
      rowColumns: [
        [1, 1, 1, 1],
        [1, 1, 1, 1],
      ],
    };
    expect(windowDivision(win, { glazing: fours })).toEqual(
      windowDivision(win, { glazing: { ...base, columns: [1, 1, 1, 1] } }),
    );
  });

  it("tiles the opening with fractional pane widths too", () => {
    // A twelve-column row on a dining-sized window: (2680 − 440) / 12 = 186.67, not whole mm.
    const glazing: Glazing = {
      columns: [1, 1, 1, 1],
      rows: [1640, 180, 180],
      barWidth: mm(40),
      rowColumns: [[1, 1, 1, 1], twelve, twelve],
    };
    const { panes, bars, frame } = windowDivision(
      { width: mm(2800), height: mm(2200) },
      { frame: { width: mm(60) }, glazing },
    );
    expect(panes).toHaveLength(28); // 4 + 12 + 12
    const top = panes.filter((p) => p.h === 180);
    expect(top).toHaveLength(24);
    for (const p of top) expect(p.w).toBeCloseTo(2240 / 12, 6);
    expect([...frame, ...panes, ...bars].reduce((a, r) => a + r.w * r.h, 0)).toBeCloseTo(2800 * 2200, 4);
  });

  it("is validated: one entry per row, each a non-empty ratio array", () => {
    expect(
      GlazingSchema.parse({
        ...base,
        rowColumns: [
          [1, 2, 1],
          [1, 1, 1, 1],
        ],
      }),
    ).toMatchObject({
      rowColumns: [
        [1, 2, 1],
        [1, 1, 1, 1],
      ],
    });
    expect(() => GlazingSchema.parse({ ...base, rowColumns: [[1, 2, 1]] })).toThrow(); // two rows, one entry
    expect(() => GlazingSchema.parse({ ...base, rowColumns: [[1, 2, 1], []] })).toThrow(); // empty entry
    expect(() =>
      GlazingSchema.parse({
        ...base,
        rowColumns: [
          [1, 2, 1],
          [0, 1],
        ],
      }),
    ).toThrow(); // non-positive
  });

  it("makes the glass-across check count the widest row, not just columns", () => {
    // 21 columns in the top row alone: 100 of frame + 1200 of bars leave no glass on a 1200 window.
    const m = glazed({
      columns: [1, 1],
      rows: [1, 1],
      barWidth: mm(60),
      rowColumns: [[1, 1], Array.from({ length: 21 }, () => 1)],
    });
    const issues = checkComponents(m);
    expect(issues.length).toBe(6); // every sash window: four 1200-wide walls and two 800-wide dormers
    expect(issues[0]).toMatchObject({
      level: "ERROR",
      id: "window-living",
      message:
        "100 mm of frame and 1200 mm of bars between 21 panes leave no glass across: the window is only 1200 mm wide",
    });
    // A widest row that fits leaves no issue.
    expect(
      checkComponents(
        glazed({
          ...base,
          rowColumns: [
            [1, 2, 1],
            [1, 1, 1, 1],
          ],
        }),
      ),
    ).toEqual([]);
  });

  it("does not invent bars from columns when every row overrides with fewer", () => {
    // Three columns of 600 mm bars would leave no glass on a 1200 window, but both rows
    // override to a single pane: the check counts the rows, not `columns` (review).
    const m = glazed({ columns: [1, 1, 1], rows: [1, 1], barWidth: mm(600), rowColumns: [[1], [1]] });
    expect(checkComponents(m)).toEqual([]);
  });

  it("labels the IFC partitioning by the rows' own counts (review)", async () => {
    const text = async (g: Glazing) => new TextDecoder().decode(await writeIfc(glazed(g), { fileName: "t.ifc" }));
    expect(
      await text({
        ...base,
        rowColumns: [
          [1, 2, 1],
          [1, 2, 1],
        ],
      }),
    ).toContain("3x2 grid");
    expect(
      await text({
        ...base,
        rowColumns: [
          [1, 2, 1],
          [1, 1, 1, 1],
        ],
      }),
    ).toContain("3/4 panes per row");
  });
});
