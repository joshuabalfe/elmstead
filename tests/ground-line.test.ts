/**
 * The measured style's ground line: a ribbon along the edges of the ground's hole for the building,
 * running on past the corners that stand out and only meeting at the ones that turn in.
 */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createGroundLine } from "../src/frontend/scene/ground-line.js";

const OVERSHOOT = { fraction: 0.1, metres: 0.5, maxCss: 100 };

/** A closed ring (first point repeated) in mm. */
const ring = (...pts: [number, number][]) => [...pts, pts[0]!].map(([x, y]) => ({ x, y }));
const SQUARE = ring([0, 0], [10000, 0], [10000, 10000], [0, 10000]);
/** An L: the notch at (5000, 5000) turns in. */
const L_SHAPE = ring([0, 0], [10000, 0], [10000, 5000], [5000, 5000], [5000, 10000], [0, 10000]);

function build(rings: ReturnType<typeof ring>[], half = 0.05, pixel = 0.02) {
  const line = createGroundLine(0x2b2722, OVERSHOOT);
  line.setRings(rings, 1.5);
  line.setScale(half, pixel);
  const position = line.object.geometry.getAttribute("position");
  const colour = line.object.geometry.getAttribute("color");
  return { line, position, colour };
}

describe("ground line", () => {
  it("builds eight vertices for each of four cross-sections along every edge", () => {
    const { position, line } = build([SQUARE]);
    expect(position.count).toBe(4 * 4 * 2);
    expect(line.object.geometry.getIndex()!.count).toBe(4 * 3 * 6);
  });

  it("lies on the ground, a little above it, and is drawn only in the style that shows it", () => {
    const { position, line } = build([SQUARE]);
    for (let i = 0; i < position.count; i++) expect(position.getY(i)).toBeCloseTo(1.5 + 0.004, 6);
    expect(line.object.visible).toBe(false);
    expect(line.object.userData.noInk).toBe(true);
  });

  it("runs on past a corner that stands out by the pen's overshoot, tapering to nothing at its tip", () => {
    const { position, colour } = build([SQUARE]);
    // The first edge runs (0,0) to (10,0) in metres: scene z is -y, so its tip lies before x = 0.
    const tip = [position.getX(0), position.getX(1)];
    expect(Math.min(...tip)).toBeCloseTo(-0.5, 5); // 10% of 10 m, capped at 0.5 m
    expect(colour.getW(0)).toBe(0);
    expect(colour.getW(2)).toBe(1); // the corner itself is full ink
    // Narrower at the tip than at the corner.
    const wide = Math.abs(position.getZ(2) - position.getZ(3));
    const narrow = Math.abs(position.getZ(0) - position.getZ(1));
    expect(narrow).toBeLessThan(wide);
  });

  it("only meets the next edge where the building's corner turns in", () => {
    const { position, colour } = build([L_SHAPE]);
    // Edge 3 runs (10,5) to (5,5): its far end is the inside corner at (5,5), at full ink and width.
    const edge = 2;
    const base = edge * 8;
    expect(colour.getW(base + 6)).toBe(1);
    expect(colour.getW(base + 0)).toBe(0); // its start, at the outside corner (10,5), runs on
    const narrowEnd = Math.abs(position.getZ(base + 6) - position.getZ(base + 7));
    const wide = Math.abs(position.getZ(base + 2) - position.getZ(base + 3));
    expect(narrowEnd).toBeCloseTo(wide, 6);
  });

  it("limits an overrun on the screen", () => {
    const small = build([SQUARE], 0.05, 0.001); // a pixel is a millimetre: 100 CSS px is 0.1 m
    expect(Math.min(small.position.getX(0), small.position.getX(1))).toBeCloseTo(-0.1, 5);
  });

  it("follows the zoom, and builds nothing from no rings", () => {
    const a = build([SQUARE], 0.05, 0.02);
    const before = a.position.getZ(1);
    a.line.setScale(0.1, 0.02);
    expect(Math.abs(a.line.object.geometry.getAttribute("position").getZ(1) - before)).toBeGreaterThan(0.01);
    const none = createGroundLine(0x2b2722, OVERSHOOT);
    none.setRings([], 0);
    none.setScale(0.05, 0.02);
    expect(none.object.visible).toBe(false);
    expect(none.object.geometry.getAttribute("position")?.count ?? 0).toBe(0);
    expect(new THREE.Box3().setFromObject(none.object).isEmpty()).toBe(true);
  });
});
