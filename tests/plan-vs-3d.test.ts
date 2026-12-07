/**
 * The 3D viewer's Top view, in plan style, must show the same walls, rooms and openings as the
 * plan. Builds each model into a temporary folder, serves it with the viewer, reads the WebGL
 * canvas back and compares it with the plan's own pixels (tests/support/plan-vs-3d.ts).
 *
 * The viewer tests are split over several files so CI can run them on separate runners; they
 * share tests/support/viewer-page.ts. This one compares the example cottage (bare and furnished) and the
 * two-storey and winder-stair fixtures; plan-vs-3d-elmstead.test.ts compares Elmstead, and viewer-storey-selection.test.ts has
 * the floor picker.
 */
import { describe, expect, it } from "vitest";
import cottage from "../models/examples/example-cottage/index.js";
import furnished from "../models/examples/example-cottage/revisions/furnished/index.js";
import twoStorey from "./fixtures/two-storey/index.js";
import winderStair from "./fixtures/winder-stair/index.js";
import { STYLES } from "../src/shared/ifc/styles.js";
import { C } from "../src/shared/render/style.js";
import { isIgnoredColour } from "./support/plan-vs-3d.js";
import { compareEveryStorey } from "./support/plan-compare.js";
import { withGableOver } from "./support/roof.js";
import { useViewer } from "./support/viewer-page.js";
import { DETAILED_VIEWPORT } from "./support/cheap-rendering.js";

useViewer(DETAILED_VIEWPORT);

describe("plan colours", () => {
  it("ignores ground and railing pixels in the plan-versus-3D comparison", () => {
    expect(isIgnoredColour(C.ground)).toBe(true);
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

describe("3D Top view against the plan", () => {
  compareEveryStorey([
    ["models/examples/example-cottage", cottage],
    ["models/examples/example-cottage/revisions/furnished", furnished],
    ["tests/fixtures/two-storey", twoStorey],
    ["tests/fixtures/winder-stair", winderStair],
    // A roofed storey with flat walls: the plan-style snapshot hides the roof, so it compares as without it.
    ["tests/fixtures/two-storey (gable roof)", withGableOver(twoStorey, "storey-first")],
  ]);
});
