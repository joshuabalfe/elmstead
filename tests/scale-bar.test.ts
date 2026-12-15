/** The sheet's scale bar and style flags, without a browser. See src/frontend/lib/scale-bar.ts. */
import { describe, expect, it } from "vitest";
import { lengthText, scaleBar } from "../src/frontend/lib/scale-bar.js";
import { drawsSheet, STYLE_IDS } from "../src/frontend/lib/view-style.js";

describe("scaleBar", () => {
  it("picks the first round length that spans 70 to 170 px", () => {
    expect(scaleBar(0.02)).toEqual({ metres: 2, px: 100 }); // 2 m is 100 px; 1 m is only 50
    expect(scaleBar(0.05)).toEqual({ metres: 5, px: 100 });
    expect(scaleBar(0.01)).toEqual({ metres: 1, px: 100 });
  });

  it("is as long on the screen as the model's length says, at any zoom", () => {
    for (const mpp of [0.003, 0.0171, 0.04, 0.2, 0.9]) {
      const bar = scaleBar(mpp)!;
      expect(bar.px).toBeCloseTo(bar.metres / mpp, 9);
      expect(bar.px).toBeGreaterThanOrEqual(70);
      expect(bar.px).toBeLessThanOrEqual(170);
    }
  });

  it("draws no bar for a scale it cannot say", () => {
    for (const mpp of [0, -1, NaN, Infinity, 1e-6, 100]) expect(scaleBar(mpp), String(mpp)).toBeNull();
  });

  it("labels lengths under a metre in millimetres", () => {
    expect(lengthText(0.5)).toBe("500 mm");
    expect(lengthText(5)).toBe("5 m");
  });
});

describe("drawsSheet", () => {
  it("is true for Drawing - Shade alone", () => {
    expect(STYLE_IDS.filter(drawsSheet)).toEqual(["drawing-shade"]);
  });
});
