/**
 * Which plan colours the plan-versus-3D comparison ignores (tests/support/plan-vs-3d.ts): what the
 * viewer's Top view draws differently from the plan, or not at all (ground, paving, grass, railings,
 * furnishings, sills and furnishing labels). Pure, so it runs in unit; the
 * comparison itself is plan-vs-3d.test.ts, in headless Chromium.
 */
import { describe, expect, it } from "vitest";
import { STYLES } from "../src/shared/ifc/styles.js";
import { C } from "../src/shared/render/style.js";
import { isIgnoredColour } from "./support/plan-vs-3d.js";

describe("plan colours", () => {
  it("ignores ground, paving, grass, soil and railing pixels in the plan-versus-3D comparison", () => {
    expect(isIgnoredColour(C.ground)).toBe(true);
    expect(isIgnoredColour(C.paving)).toBe(true);
    expect(isIgnoredColour(C.grass)).toBe(true);
    expect(isIgnoredColour(C.soil)).toBe(true);
    expect(isIgnoredColour(C.railing)).toBe(true);
  });

  it("ignores furnishing pixels in the plan-versus-3D comparison", () => {
    expect(isIgnoredColour(C.furniture)).toBe(true);
    expect(isIgnoredColour(C.sanitary)).toBe(true);
  });

  it("ignores window sill pixels in the plan-versus-3D comparison", () => {
    const hex = `#${STYLES.sill.rgb
      .map((c) =>
        Math.round(c * 255)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")}`;
    expect(isIgnoredColour(hex)).toBe(true);
  });

  it("ignores furnishing label pixels in the plan-versus-3D comparison", () => {
    expect(isIgnoredColour(C.ink)).toBe(true);
  });
});
