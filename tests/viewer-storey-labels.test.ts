/**
 * Which storey's plan annotations the viewer draws: only the topmost shown storey's room labels,
 * dimensions and constraints, so a floor choice reads as that floor's plan. The floor picker is in
 * viewer-storey-selection.test.ts. See plan-vs-3d.test.ts.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { formatJson } from "../src/backend/cli/json-format.js";
import { roomTags } from "../src/shared/render/plan.js";
import { model, outDir, publish, samePixels, useViewer, viewOf } from "./support/viewer-page.js";

useViewer();

describe("storey annotations", () => {
  it("draws only the topmost shown storey's room labels and dimensions", async () => {
    // The kitchen's party wall rises to carry its lean-to roof, above the room's ceiling. Lying at
    // the tallest wall's height, the ground floor's labels floated clear of the roof and showed from
    // outside with every storey chosen. A lower storey's plan must not draw while a storey above it
    // is shown, however tall its walls are.
    await publish("test-topmost-labels", await model("models/williamson-street"));
    const query = "view=sw&snapshot=1&style=plan&roof=1";
    const withLabels = await viewOf("test-topmost-labels", `${query}&labels=1`);
    const withoutLabels = await viewOf("test-topmost-labels", `${query}&labels=0`);
    // The topmost storey is the attic, with no rooms and its dimensions under the roof from here, so
    // hiding every lower storey's labels and dimensions leaves the bare model.
    expect(samePixels(withLabels, withoutLabels)).toBe(true);
    // The chosen floor keeps its labels: ground alone, and the cumulative choice ending at the first
    // floor. Without this the test would pass if no labels ever drew.
    for (const storeys of ["storey-ground", "storey-ground,storey-first-floor"]) {
      const chosen = await viewOf("test-topmost-labels", `${query}&labels=1&storeys=${storeys}`);
      const bare = await viewOf("test-topmost-labels", `${query}&labels=0&storeys=${storeys}`);
      expect(samePixels(chosen, bare), storeys).toBe(false);
    }
  }, 120_000);

  it("hides a lower storey's constraints with its labels", async () => {
    // A ground-floor measurement at the same ceiling height as the labels: with every storey shown,
    // it sat over the kitchen's lean-to roof. Only the topmost shown storey's annotations may draw.
    const m = await model("models/williamson-street");
    await publish("test-topmost-constraints", m);
    const kitchen = roomTags(m.storeys.find((s) => s.id === "storey-ground")!).find((t) => t.id === "room-kitchen")!;
    const [x, y] = [kitchen.at.x, kitchen.at.y];
    writeFileSync(
      join(outDir, "test-topmost-constraints.constraints.json"),
      formatJson([
        {
          id: "kitchen-width",
          scope: "storey-ground",
          storey: "storey-ground",
          from: { x: x - 500, y },
          to: { x: x + 500, y },
          span: { from: { x: x - 500, y }, to: { x: x + 500, y } },
          distance: 1000,
        },
      ]),
    );
    const query = "view=sw&snapshot=1&style=plan&roof=1&labels=0";
    const withConstraints = await viewOf("test-topmost-constraints", `${query}&constraints=1`);
    const withoutConstraints = await viewOf("test-topmost-constraints", `${query}&constraints=0`);
    expect(samePixels(withConstraints, withoutConstraints)).toBe(true);
  }, 120_000);
});
