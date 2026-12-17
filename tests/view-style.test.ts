/** The viewer's style list and `?style=` parsing, without a browser. See src/frontend/lib/view-style.ts. */
import { describe, expect, it } from "vitest";
import {
  defaultStyle,
  drawsGround,
  drawsSheet,
  isDrawing,
  isPostProcessed,
  isStyleId,
  parseStyle,
  STYLE_IDS,
  STYLE_INFO,
} from "../src/frontend/lib/view-style.js";

const query = (q: string) => new URLSearchParams(q);

describe("the style list", () => {
  it("has the five styles, plan and ifc first, in the selector's order", () => {
    expect([...STYLE_IDS]).toEqual(["plan", "ifc", "blueprint", "sketch", "drawing-wash", "drawing-shade"]);
    expect(STYLE_INFO.map((s) => s.id)).toEqual([...STYLE_IDS]);
  });

  it("gives each style a distinct label and a one-line description", () => {
    expect(new Set(STYLE_INFO.map((s) => s.label)).size).toBe(STYLE_INFO.length);
    for (const { label, description } of STYLE_INFO) {
      expect(label.trim()).not.toBe("");
      expect(description.trim()).not.toBe("");
      expect(description).not.toContain("\n");
    }
  });

  it("recognises exactly the six ids", () => {
    for (const id of STYLE_IDS) expect(isStyleId(id)).toBe(true);
    for (const bad of ["", "Plan", "watercolour", "plan ", null, undefined, 3]) expect(isStyleId(bad)).toBe(false);
  });
});

describe("parseStyle", () => {
  it.each(STYLE_IDS)("takes ?style=%s in the interactive viewer and in a snapshot", (id) => {
    expect(parseStyle(query(`style=${id}`), false)).toBe(id);
    expect(parseStyle(query(`style=${id}`), true)).toBe(id);
  });

  it("still takes the old ?style=measured, as Drawing - Wash", () => {
    expect(parseStyle(query("style=measured"), false)).toBe("drawing-wash");
    expect(parseStyle(query("style=measured"), true)).toBe("drawing-wash");
    expect(isStyleId("measured")).toBe(false);
    expect(parseStyle(query("style=constructor"), false)).toBe("plan");
  });

  it("labels the two Drawing styles", () => {
    expect(STYLE_INFO.filter((s) => isDrawing(s.id)).map((s) => s.label)).toEqual([
      "Drawing - Wash",
      "Drawing - Shade",
    ]);
  });

  it("defaults to plan interactively and ifc in a snapshot", () => {
    expect(defaultStyle(false)).toBe("plan");
    expect(defaultStyle(true)).toBe("ifc");
    expect(parseStyle(query(""), false)).toBe("plan");
    expect(parseStyle(query("snapshot=1"), true)).toBe("ifc");
  });

  it("treats ?style=tiltshift, a style that was built and parked, like any unknown value", () => {
    expect(isStyleId("tiltshift")).toBe(false);
    expect(parseStyle(query("style=tiltshift"), false)).toBe("plan");
    expect(parseStyle(query("style=tiltshift"), true)).toBe("ifc");
  });

  it("ignores an unknown or empty value, giving the mode's default", () => {
    for (const q of ["style=watercolour", "style=", "style=PLAN", "style=plan,ifc"]) {
      expect(parseStyle(query(q), false), q).toBe("plan");
      expect(parseStyle(query(q), true), q).toBe("ifc");
    }
  });
});

describe("drawsSheet", () => {
  it("is true for Drawing - Shade alone", () => {
    expect(STYLE_IDS.filter(drawsSheet)).toEqual(["drawing-shade"]);
  });
});

describe("isPostProcessed", () => {
  it("is true for the four effect styles and false for plan and ifc", () => {
    expect(STYLE_IDS.filter(isPostProcessed)).toEqual(["blueprint", "sketch", "drawing-wash", "drawing-shade"]);
  });
});

describe("drawsGround", () => {
  it("is false only for blueprint, whose drafting grid stands in for the ground", () => {
    expect(STYLE_IDS.filter((id) => !drawsGround(id))).toEqual(["blueprint"]);
  });
});
