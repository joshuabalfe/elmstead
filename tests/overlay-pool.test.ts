/**
 * The overlay pool's text planes: a text drawn again reuses its plane, and a sweep frees the planes
 * not handed out since the last one, so a session of rebuilds that change the dimensions does not
 * keep every old texture. The label texture is stubbed: it needs a canvas, which the unit project has
 * not got.
 */
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/frontend/scene/text.js", () => ({
  labelTexture: () => ({ map: new THREE.Texture(), width: 40, height: 10, centreDy: 0 }),
}));

const { createOverlayPool } = await import("../src/frontend/scene/overlay.js");

const label = (text: string) => ({ text, attrs: { "font-size": 12, fill: "#5a5a5a" } });

describe("overlay pool texts", () => {
  it("reuses a text's plane, and a sweep frees only the planes not handed out since the last", () => {
    const pool = createOverlayPool();
    const kept = pool.text(label("3.2 m"), 1);
    const dropped = pool.text(label("4.5 m"), 1);
    expect(pool.text(label("3.2 m"), 1)).toBe(kept);
    pool.sweepTexts(); // both were handed out since the pool was made
    expect(pool.has(kept.material) && pool.has(dropped.material)).toBe(true);

    // The next drawing draws only the first text.
    expect(pool.text(label("3.2 m"), 1)).toBe(kept);
    const spies = [dropped.material, dropped.map, dropped.geometry].map((r) => vi.spyOn(r, "dispose"));
    const keptSpy = vi.spyOn(kept.material, "dispose");
    pool.sweepTexts();
    for (const spy of spies) expect(spy).toHaveBeenCalled();
    expect(keptSpy).not.toHaveBeenCalled();
    expect(pool.has(dropped.material) || pool.has(dropped.map) || pool.has(dropped.geometry)).toBe(false);
    expect(pool.has(kept.material) && pool.has(kept.map) && pool.has(kept.geometry)).toBe(true);
    // A text drawn again after its plane was swept gets a new one.
    expect(pool.text(label("4.5 m"), 1)).not.toBe(dropped);
    pool.dispose();
    expect(keptSpy).toHaveBeenCalled();
  });
});

describe("overlay pool text keys", () => {
  it("hands out one plane per text, size, weight, fill, halo and anisotropy, and no more", () => {
    const pool = createOverlayPool();
    const plain = pool.text(label("3.2 m"), 1);
    const attrs = (extra: Record<string, unknown>) => ({
      text: "3.2 m",
      attrs: { "font-size": 12, fill: "#5a5a5a", ...extra },
    });
    expect(pool.text(attrs({}), 1)).toBe(plain);
    for (const [what, text, anisotropy] of [
      ["fill", attrs({ fill: "#000" }), 1],
      ["weight", attrs({ "font-weight": "bold" }), 1],
      ["size", attrs({ "font-size": 14 }), 1],
      ["halo colour", attrs({ stroke: "#fff" }), 1],
      ["halo width", attrs({ "stroke-width": 3 }), 1],
      ["anisotropy", attrs({}), 4],
    ] as const)
      expect(pool.text(text, anisotropy), what).not.toBe(plain);
    pool.dispose();
  });
});
