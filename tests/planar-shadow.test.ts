/**
 * Planar ground shadows (openspec change elm-111-planar-ground-shadows): the projection, UV mapping, fade
 * strength, target sizing and shader source the sun rig's projected ground-shadow pass is built from.
 */
import { describe, expect, it } from "vitest";
import {
  groundPlanUv,
  planarShadowStrength,
  planarTargetSize,
  PLANAR_FRAGMENT_SHADER,
  PLANAR_VERTEX_SHADER,
  projectToGround,
  sceneGroundUv,
} from "../src/frontend/scene/planar-shadow.js";

describe("projecting a caster onto the ground", () => {
  const sun = { x: 0.6, y: 0.8, z: 0 }; // unit vector toward the sun: east and up

  it("leaves a point on the ground where it is", () => {
    expect(projectToGround({ x: 2, y: 0, z: -3 }, sun, 0)).toEqual({ x: 2, y: 0, z: -3 });
  });

  it("moves a raised point away from the sun in proportion to its height", () => {
    // height 4 / sun.y 0.8 = 5 along the ray; x moves 5 * 0.6 = 3 west.
    expect(projectToGround({ x: 10, y: 4, z: -2 }, sun, 0)).toEqual({ x: 7, y: 0, z: -2 });
    // relative to a ground plane at 1 m
    expect(projectToGround({ x: 10, y: 5, z: -2 }, sun, 1)).toEqual({ x: 7, y: 1, z: -2 });
  });

  it("projects a north-south sun along z with the right sign", () => {
    const north = { x: 0, y: 0.5, z: -Math.sqrt(0.75) }; // toward plan north (-scene z)
    const ground = projectToGround({ x: 0, y: 2, z: 1 }, north, 0);
    // height 2 / 0.5 = 4 along the ray; z shifts by -(-sqrt.75)*4 = +3.46 (south)
    expect(ground.x).toBeCloseTo(0, 12);
    expect(ground.y).toBe(0);
    expect(ground.z).toBeCloseTo(1 + Math.sqrt(0.75) * 4, 12);
  });
});

describe("ground bounds UV", () => {
  const bounds = { minX: -1000, minY: 2000, maxX: 3000, maxY: 6000 };

  it("maps plan millimetres to 0..1 over the bounds", () => {
    expect(groundPlanUv(-1000, 2000, bounds)).toEqual({ u: 0, v: 0 });
    expect(groundPlanUv(3000, 6000, bounds)).toEqual({ u: 1, v: 1 });
    expect(groundPlanUv(1000, 4000, bounds)).toEqual({ u: 0.5, v: 0.5 });
  });

  it("converts scene x and z (z minus plan y) to the same UV", () => {
    // scene point (x=1 m, z=-4 m) is plan (1000, 4000) mm
    expect(sceneGroundUv(1, -4, bounds)).toEqual(groundPlanUv(1000, 4000, bounds));
    expect(sceneGroundUv(1, -4, bounds)).toEqual({ u: 0.5, v: 0.5 });
  });

  it("normalises a non-square ground separately on each axis", () => {
    const wide = { minX: 0, minY: 0, maxX: 2000, maxY: 1000 };
    expect(groundPlanUv(1000, 500, wide)).toEqual({ u: 0.5, v: 0.5 });
  });
});

describe("fading ground shadow strength", () => {
  it("is full at solid and falls with both the caster's and the ground's fade", () => {
    expect(planarShadowStrength(1, 1)).toBe(1);
    expect(planarShadowStrength(0.5, 1)).toBeCloseTo(0.5, 12);
    expect(planarShadowStrength(1, 0.5)).toBeCloseTo(0.5, 12);
    expect(planarShadowStrength(0.8, 0.4)).toBeCloseTo(0.2, 12);
  });

  it("goes out before the model's last trace: at a third or less nothing remains", () => {
    expect(planarShadowStrength(0.3, 1)).toBe(0);
    expect(planarShadowStrength(0.1, 1)).toBe(0);
    expect(planarShadowStrength(1, 0.2)).toBe(0);
    expect(planarShadowStrength(0, 1)).toBe(0);
  });

  it("rises smoothly from a third to a half", () => {
    expect(planarShadowStrength(0.4, 1)).toBeCloseTo(0.2, 12);
    expect(planarShadowStrength(0.45, 1)).toBeCloseTo(0.45 * 0.84375, 12);
  });
});

describe("projected target size", () => {
  it("aims at 2 cm world texels over the bounds", () => {
    // Elmstead with Context off: 95.524 m x 74.919 m
    expect(planarTargetSize({ minX: 0, minY: 0, maxX: 95524, maxY: 74919 }, 8192, 4)).toEqual({
      width: 4776,
      height: 3746,
      samples: 4,
    });
  });

  it("clamps the long edge to the device's texture and renderbuffer limits", () => {
    const bounds = { minX: 0, minY: 0, maxX: 192199, maxY: 151424 }; // Elmstead with Context on
    expect(planarTargetSize(bounds, 8192, 4)).toEqual({ width: 8192, height: 7571, samples: 4 });
    expect(planarTargetSize(bounds, 4096, 4)).toEqual({ width: 4096, height: 4096, samples: 4 });
  });

  it("turns MSAA off with the canvas antialias setting and clamps samples", () => {
    const bounds = { minX: 0, minY: 0, maxX: 95524, maxY: 74919 };
    expect(planarTargetSize(bounds, 8192, 0).samples).toBe(0);
    expect(planarTargetSize(bounds, 8192, 2).samples).toBe(2);
    expect(planarTargetSize(bounds, 8192, 16).samples).toBe(4);
  });

  it("never asks for a non-positive or sub-minimum edge", () => {
    expect(planarTargetSize({ minX: 0, minY: 0, maxX: 0, maxY: 0 }, 8192, 4)).toEqual({
      width: 64,
      height: 64,
      samples: 4,
    });
  });
});

describe("the projected shadow shaders", () => {
  it("project onto the ground plane and map through the bounds", () => {
    expect(PLANAR_VERTEX_SHADER).toContain("uSunToSun");
    expect(PLANAR_VERTEX_SHADER).toContain("vRawWorld");
    expect(PLANAR_VERTEX_SHADER).toContain("vGroundScene");
    expect(PLANAR_VERTEX_SHADER).toContain("planMm = vec2( projected.x * 1000.0, -projected.z * 1000.0 )");
    expect(PLANAR_VERTEX_SHADER).toContain("gl_Position = vec4( uv * 2.0 - 1.0, 0.0, 1.0 )");
    expect(PLANAR_VERTEX_SHADER).toContain("#ifdef USE_INSTANCING");
    expect(PLANAR_VERTEX_SHADER).toContain("local = instanceMatrix * local;");
  });

  it("clip below ground and clip casters by world-space section planes", () => {
    expect(PLANAR_FRAGMENT_SHADER).toContain("if ( vRawWorld.y <= uGroundY + 0.01 ) discard;");
    expect(PLANAR_FRAGMENT_SHADER).toContain("uClipPlanes");
    expect(PLANAR_FRAGMENT_SHADER).toContain("dot( vRawWorld, uClipPlanes[ i ].xyz ) + uClipPlanes[ i ].w < 0.0");
    expect(PLANAR_FRAGMENT_SHADER).toContain("uClipIntersection");
  });

  it("take the lesser of caster and ground fade with the early cut-off", () => {
    expect(PLANAR_FRAGMENT_SHADER).toContain("vRawWorld.xz - uFadeFrom");
    expect(PLANAR_FRAGMENT_SHADER).toContain("vGroundScene - uFadeFrom");
    expect(PLANAR_FRAGMENT_SHADER).toContain("float f = min( casterFade, groundFade );");
    expect(PLANAR_FRAGMENT_SHADER).toContain("strength = f * smoothstep( 0.3, 0.5, f );");
    expect(PLANAR_FRAGMENT_SHADER).toContain("gl_FragColor = vec4( vec3( strength ), 1.0 );");
  });
});
