import { describe, expect, it } from "vitest";
import {
  archClippedArea,
  archClipRectOutline,
  archGeometry,
  archHeadBandOutline,
  archOpeningArea,
  archOpeningOutline,
  archSegmentArea,
  archTopAt,
  outlineArea,
} from "../src/shared/geometry/arch.js";
import { divisionArea, windowDivision } from "../src/shared/geometry/window.js";
import { mm } from "../src/backend/model/index.js";

describe("arch geometry", () => {
  it("a semicircle has radius half the width and its centre on the springing line", () => {
    const a = archGeometry(1000, 1000, 500);
    expect(a.R).toBe(500);
    expect(a.springing).toBe(500);
    expect(a.cx).toBe(500);
    expect(a.cz).toBe(500);
  });

  it("a segmental arch has a larger radius and its centre below the springing line", () => {
    const a = archGeometry(1200, 1600, 300);
    expect(a.R).toBe(750); // (300² + 600²) / (2·300)
    expect(a.springing).toBe(1300);
    expect(a.cz).toBe(850); // 1300 - (750 - 300)
  });

  it("the arc meets the springing corners and the apex", () => {
    const a = archGeometry(1000, 1000, 500);
    expect(archTopAt(a, 0)).toBeCloseTo(500);
    expect(archTopAt(a, 1000)).toBeCloseTo(500);
    expect(archTopAt(a, 500)).toBeCloseTo(1000);
    expect(archTopAt(a, 250)).toBeCloseTo(500 + Math.sqrt(500 ** 2 - 250 ** 2));
  });

  it("a semicircle's head area is π R² / 2", () => {
    const a = archGeometry(1000, 1000, 500);
    expect(archSegmentArea(a)).toBeCloseTo((Math.PI * 500 ** 2) / 2);
    expect(archOpeningArea(a)).toBeCloseTo(1000 * 500 + (Math.PI * 500 ** 2) / 2);
  });

  it("a segmental head area matches R²·acos((R-r)/R) - (R-r)·(width/2)", () => {
    const a = archGeometry(1200, 1600, 300);
    const expected = 750 ** 2 * Math.acos(450 / 750) - 450 * 600;
    expect(archSegmentArea(a)).toBeCloseTo(expected);
    expect(archOpeningArea(a)).toBeCloseTo(1200 * 1300 + expected);
  });
});

describe("arch clipped area", () => {
  const a = archGeometry(1000, 1000, 500);

  it("the whole opening clips to its full area", () => {
    expect(archClippedArea(a, 0, 1000, 0, 1000)).toBeCloseTo(archOpeningArea(a));
  });

  it("a piece wholly below the springing keeps its full rect area", () => {
    expect(archClippedArea(a, 200, 400, 100, 500)).toBeCloseTo(200 * 400);
  });

  it("a partial-width bar in the head is clipped, not rect-minus-segment", () => {
    const area = archClippedArea(a, 100, 120, 500, 950);
    expect(area).toBeGreaterThan(0);
    expect(area).toBeLessThan(20 * 450); // less than its unclipped rect
    expect(area).toBeCloseTo(6250, -2); // ~20 mm × ~312 mm under the arc
  });

  it("a corner piece above the arc clips to zero", () => {
    expect(archClippedArea(a, 0, 50, 950, 1000)).toBe(0);
  });

  it("a grid of clipped pieces adds up to the opening area", () => {
    for (const rise of [500, 300, 200]) {
      const g = archGeometry(1000, 1000, rise);
      let sum = 0;
      const xs = [0, 250, 500, 750, 1000];
      const zs = [0, 250, 500, 750, 1000];
      for (let i = 0; i < xs.length - 1; i++)
        for (let j = 0; j < zs.length - 1; j++) sum += archClippedArea(g, xs[i]!, xs[i + 1]!, zs[j]!, zs[j + 1]!);
      expect(sum).toBeCloseTo(archOpeningArea(g));
    }
  });
});

describe("arched window division", () => {
  const designs = [
    undefined,
    { glazing: { columns: [1, 1, 1], rows: [1, 1], barWidth: mm(60) } },
    { glazing: { columns: [1, 1], rows: [1, 1, 1], barWidth: mm(40) } },
  ];
  it("clipped piece areas add up to the arched opening area", () => {
    for (const rise of [500, 300, 200]) {
      const win = { width: mm(1000), height: mm(1000), arch: { rise: mm(rise) } };
      for (const design of designs) {
        const d = windowDivision(win, design);
        expect(divisionArea(d)).toBeCloseTo(archOpeningArea(archGeometry(1000, 1000, rise)));
      }
    }
  });
  it("a square window's division area is width × height", () => {
    const d = windowDivision({ width: mm(1000), height: mm(1000) }, designs[1]);
    expect(divisionArea(d)).toBeCloseTo(1000 * 1000);
    expect(d.arch).toBeUndefined();
  });
});

describe("arch elevation outlines", () => {
  it("the opening outline tessellates just under the exact area", () => {
    for (const rise of [500, 300, 200]) {
      const a = archGeometry(1000, 1000, rise);
      const exact = archOpeningArea(a);
      const meshed = outlineArea(archOpeningOutline(a));
      expect(meshed).toBeLessThan(exact); // an inscribed polyline
      expect(meshed).toBeGreaterThan(exact * 0.999); // within 0.1% at 64 steps
    }
  });

  it("a piece below the springing clips to its rect exactly", () => {
    const a = archGeometry(1000, 1000, 500);
    expect(outlineArea(archClipRectOutline(a, 200, 400, 100, 500))).toBeCloseTo(200 * 400);
  });

  it("a corner piece above the arc clips to nothing", () => {
    const a = archGeometry(1000, 1000, 500);
    expect(archClipRectOutline(a, 0, 50, 950, 1000)).toEqual([]);
  });

  it("a grid of clipped piece outlines adds up to the opening outline", () => {
    for (const rise of [500, 300, 200]) {
      const win = { width: mm(1000), height: mm(1000), arch: { rise: mm(rise) } };
      const d = windowDivision(win, { glazing: { columns: [1, 1, 1], rows: [1, 1], barWidth: mm(60) } });
      const a = d.arch!;
      const clip = (rs: typeof d.panes, arc: typeof d.arch) =>
        rs.reduce((s, r) => s + outlineArea(archClipRectOutline(arc!, r.x, r.x + r.w, r.z, r.z + r.h)), 0);
      const sum =
        clip([...d.panes, ...d.bars], d.innerArch) + clip(d.frame, a) + (d.archHead ? outlineArea(d.archHead) : 0);
      // Each piece tessellates its own stretch, so the sum agrees with the opening outline to within
      // the chord error (the exact integral areas add up precisely; see divisionArea above).
      const opening = outlineArea(archOpeningOutline(a));
      expect(Math.abs(sum - opening) / opening).toBeLessThan(0.001);
    }
  });

  it("the head return band is a concentric band of constant perpendicular width", () => {
    for (const rise of [500, 300]) {
      const a = archGeometry(1000, 1000, rise);
      const t = 20;
      const band = archHeadBandOutline(a, 100, 900, t);
      const half = band.length / 2;
      const radius = (p: { x: number; y: number }) => Math.hypot(p.x - a.cx, p.y - a.cz);
      for (const p of band.slice(0, half)) expect(radius(p)).toBeCloseTo(a.R, 6);
      for (const p of band.slice(half)) expect(radius(p)).toBeCloseTo(a.R - t, 6);
    }
  });
});
