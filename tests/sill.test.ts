import { describe, expect, it } from "vitest";
import {
  dormerSill,
  outsideFace,
  SILL_DROP,
  SILL_EMBED,
  SILL_HORN,
  SILL_PROUD,
  SILL_THICKNESS,
  wallSill,
} from "../src/shared/geometry/sill.js";
import { deg } from "../src/backend/model/index.js";
import type { Dormer, Room, Wall, Window } from "../src/shared/schema/schema.js";

/** A 300 mm wall along +X, centred on the line y = 0, so its left face is y = 150 and its right y = -150. */
const wall = {
  id: "wall-a",
  start: { x: 0, y: 0 },
  end: { x: 4000, y: 0 },
  thickness: 300,
  justification: "centre",
} as unknown as Wall;

const win = (extra: Partial<Window> = {}): Window =>
  ({
    kind: "window",
    id: "window-a",
    wallId: "wall-a",
    offsetAlongWall: 1000,
    width: 1200,
    height: 1000,
    sillHeight: 900,
    ...extra,
  }) as unknown as Window;

const roomOn = (side: "left" | "right"): Room =>
  ({
    outline:
      side === "left"
        ? [
            { x: 0, y: 150 },
            { x: 4000, y: 150 },
            { x: 4000, y: 3000 },
            { x: 0, y: 3000 },
          ]
        : [
            { x: 0, y: -3000 },
            { x: 4000, y: -3000 },
            { x: 4000, y: -150 },
            { x: 0, y: -150 },
          ],
  }) as unknown as Room;

describe("outsideFace", () => {
  it("is the face without a room", () => {
    expect(outsideFace(wall, win(), [roomOn("left")])).toBe("right");
    expect(outsideFace(wall, win(), [roomOn("right")])).toBe("left");
  });

  it("falls back to the right face with no room on either side", () => {
    expect(outsideFace(wall, win(), [])).toBe("right");
  });

  it("is undefined with rooms on both sides", () => {
    expect(outsideFace(wall, win(), [roomOn("left"), roomOn("right")])).toBeUndefined();
  });
});

describe("wallSill", () => {
  it("is a 1300 by 80 by 30 board outside the right face when the room is on the left", () => {
    const s = wallSill(wall, win(), [roomOn("left")])!;
    expect(s).toMatchObject({
      side: "right",
      width: 1200 + 2 * SILL_HORN,
      centreX: 0,
      depth: SILL_EMBED + SILL_PROUD,
      thickness: SILL_THICKNESS,
    });
    expect(s.volume).toBe(1300 * 80 * 30);
    // Its top is 1 mm below the opening's bottom, clear of the wall's own sill face.
    expect(s.bottom + s.thickness).toBe(-SILL_DROP);
    // Spans -150 - proud to -150 + 20 across the wall, from mid-thickness.
    expect(s.centreY - s.depth / 2).toBe(-150 - SILL_PROUD);
    expect(s.centreY + s.depth / 2).toBe(-150 + SILL_EMBED);
  });

  it("stands on the left face when the room is on the right", () => {
    const s = wallSill(wall, win(), [roomOn("right")])!;
    expect(s.side).toBe("left");
    expect(s.centreY - s.depth / 2).toBe(150 - SILL_EMBED);
    expect(s.centreY + s.depth / 2).toBe(150 + SILL_PROUD);
  });

  it("uses the right face with no room modelled", () => {
    expect(wallSill(wall, win(), [])?.side).toBe("right");
  });

  it("is undefined between two rooms and when switched off", () => {
    expect(wallSill(wall, win(), [roomOn("left"), roomOn("right")])).toBeUndefined();
    expect(wallSill(wall, win({ externalSill: false }), [])).toBeUndefined();
  });

  it("is still written when externalSill is true", () => {
    expect(wallSill(wall, win({ externalSill: true }), [])).toBeDefined();
  });

  it("widens with a reveal that splays to the outside face", () => {
    const reveal = { face: "right", angle: deg(45) } as const;
    const s = wallSill(wall, win({ reveal }), [roomOn("left")])!;
    // The splay is half the wall thickness × tan 45° = 150 on each side.
    expect(s.width).toBe(1200 + 2 * 150 + 2 * SILL_HORN);
    expect(s.centreX).toBe(0);
    expect(s.volume).toBe((1200 + 300 + 100) * 80 * 30);
  });

  it("ignores a reveal that splays to the inside face", () => {
    const reveal = { face: "left", angle: deg(45) } as const;
    expect(wallSill(wall, win({ reveal }), [roomOn("left")])!.width).toBe(1300);
  });
});

describe("dormerSill", () => {
  const dormer = (extra: Partial<Dormer["window"]> = {}) =>
    ({ window: { width: 900, height: 1000, sillHeight: 300, ...extra } }) as Pick<Dormer, "window">;

  it("stands 60 mm proud of the front wall's outer face and 20 mm into it, a horn wider each side", () => {
    const s = dormerSill(dormer())!;
    expect(s).toMatchObject({ width: 1000, centreX: 0, z: -SILL_PROUD, depth: 80, thickness: 30 });
    expect(s.volume).toBe(1000 * 80 * 30);
  });

  it("is undefined when switched off", () => {
    expect(dormerSill(dormer({ externalSill: false }))).toBeUndefined();
  });
});
