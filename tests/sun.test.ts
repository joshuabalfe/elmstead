/** The sun's arc, its URL value and its light, without a browser. See src/frontend/lib/sun.ts. */
import { describe, expect, it } from "vitest";
import {
  clampSun,
  parseSun,
  sunAzimuth,
  sunDirection,
  sunElevation,
  sunLabel,
  sunLighting,
  SUN_DEFAULT,
} from "../src/frontend/lib/sun.js";
import { SHADOW_MIN_ELEVATION } from "../src/shared/geometry/sun.js";

const query = (q: string) => new URLSearchParams(q);
const unit = (v: { x: number; y: number; z: number }) => Math.hypot(v.x, v.y, v.z);

describe("parseSun", () => {
  it("is off when the parameter is absent, empty or not a finite number", () => {
    for (const q of ["", "x=1", "sun=", "sun=%20", "sun=afternoon", "sun=Infinity", "sun=-Infinity", "sun=NaN"])
      expect(parseSun(query(q)), q).toBeNull();
  });

  it("takes 0 as the east end, not off", () => {
    expect(parseSun(query("sun=0"))).toBe(0);
  });

  it("clamps a finite value to the arc", () => {
    expect(parseSun(query("sun=2"))).toBe(1);
    expect(parseSun(query("sun=-1"))).toBe(0);
    expect(parseSun(query("sun=0.75"))).toBe(0.75);
  });

  it("ignores surrounding whitespace", () => {
    expect(parseSun(query("sun=%200.25%20"))).toBe(0.25);
  });
});

describe("clampSun", () => {
  it("keeps a value on the arc", () => {
    expect(clampSun(0)).toBe(0);
    expect(clampSun(0.25)).toBe(0.25);
    expect(clampSun(1)).toBe(1);
  });

  it("brings a value outside the arc to an end", () => {
    expect(clampSun(2)).toBe(1);
    expect(clampSun(-2)).toBe(0);
  });
});

describe("the arc", () => {
  it("runs from east through south to west", () => {
    expect(sunAzimuth(0)).toBe(90);
    expect(sunAzimuth(SUN_DEFAULT)).toBe(180);
    expect(sunAzimuth(1)).toBe(270);
  });

  it("is low at the ends and high at midday", () => {
    expect(sunElevation(0)).toBeCloseTo(SHADOW_MIN_ELEVATION, 6);
    expect(sunElevation(SUN_DEFAULT)).toBeCloseTo(60, 6);
    expect(sunElevation(1)).toBeCloseTo(SHADOW_MIN_ELEVATION, 6);
  });
});

describe("sunDirection", () => {
  it("points east at the east end", () => {
    const d = sunDirection(0, 0);
    expect(d.x).toBeGreaterThan(0);
    expect(d.z).toBeCloseTo(0, 9);
    expect(d.y).toBeGreaterThan(0);
    expect(unit(d)).toBeCloseTo(1, 9);
  });

  it("points plan-south at midday", () => {
    const d = sunDirection(SUN_DEFAULT, 0);
    expect(d.x).toBeCloseTo(0, 9);
    expect(d.z).toBeGreaterThan(0);
    expect(d.y).toBeCloseTo(Math.sin((60 * Math.PI) / 180), 9);
  });

  it("points west at the west end", () => {
    const d = sunDirection(1, 0);
    expect(d.x).toBeLessThan(0);
    expect(d.z).toBeCloseTo(0, 9);
  });

  it("mirrors the arc about south", () => {
    const morning = sunDirection(0.25, 0);
    const afternoon = sunDirection(0.75, 0);
    expect(afternoon.x).toBeCloseTo(-morning.x, 9);
    expect(afternoon.z).toBeCloseTo(morning.z, 9);
    expect(afternoon.y).toBeCloseTo(morning.y, 9);
  });

  it("turns with the model's north angle: true south on a model turned 153° is plan north-east", () => {
    const d = sunDirection(SUN_DEFAULT, 153);
    expect(d.x).toBeGreaterThan(0);
    expect(d.z).toBeLessThan(0); // plan +y is −z
    expect(unit(d)).toBeCloseTo(1, 9);
  });

  it("is a unit vector across the arc and every north angle", () => {
    for (const value of [0, 0.25, 0.5, 0.75, 1])
      for (const north of [0, 37, 153, 180, 270])
        expect(unit(sunDirection(value, north)), `${value} ${north}`).toBeCloseTo(1, 9);
  });
});

describe("sunLabel", () => {
  it("names the nearest end or the middle", () => {
    expect(sunLabel(0)).toBe("E");
    expect(sunLabel(0.2)).toBe("E");
    expect(sunLabel(0.25)).toBe("S");
    expect(sunLabel(0.5)).toBe("S");
    expect(sunLabel(0.75)).toBe("S");
    expect(sunLabel(0.8)).toBe("W");
    expect(sunLabel(1)).toBe("W");
  });
});

describe("sunLighting", () => {
  it("is white and strongest at midday", () => {
    expect(sunLighting(SUN_DEFAULT)).toEqual({ rgb: [1, 1, 1], intensity: 1.8 });
  });

  it("is the same warm, dimmer light at both ends", () => {
    const morning = sunLighting(0);
    const afternoon = sunLighting(1);
    expect(morning.rgb).toEqual(afternoon.rgb);
    expect(morning.intensity).toBe(afternoon.intensity);
    expect(morning.intensity).toBeLessThan(1.8);
  });

  it("warms towards red at the ends", () => {
    const [r, g, b] = sunLighting(0).rgb;
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
  });
});
