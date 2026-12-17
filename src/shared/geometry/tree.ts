/**
 * Derived tree geometry (proof of concept). A tree stores a form, a position and four lengths; the
 * trunk and crown follow from them as a few extruded solids ("parts"), so the IFC body, the
 * round-trip volume and the plan symbol cannot disagree.
 *
 * Each part is a circle or a rectangle extruded `length` along `axis` from `origin`; `ref` is the
 * profile's local x direction (unit, square to `axis`). The frame's origin is the centre of the
 * trunk's base on the floor, z up. Parts may overlap, so the volume is the sum of the parts' own
 * volumes, which is what the IFC mesh measures (it adds each solid's signed volume).
 */
import type { Tree, TreeForm } from "../schema/schema.js";
import { v, type Vec } from "./vec.js";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type TreeProfile = { kind: "circle"; radius: number } | { kind: "rect"; width: number; thick: number };

export interface TreePart {
  role: "trunk" | "crown" | "bulb" | "frond";
  profile: TreeProfile;
  origin: Vec3;
  axis: Vec3;
  ref: Vec3;
  length: number;
}

const UP: Vec3 = { x: 0, y: 0, z: 1 };
const EAST: Vec3 = { x: 1, y: 0, z: 0 };
const rad = (d: number) => (d * Math.PI) / 180;

/** A vertical disc of `radius` and `length`, with its base at height `z`. */
const disc = (role: TreePart["role"], radius: number, z: number, length: number): TreePart => ({
  role,
  profile: { kind: "circle", radius },
  origin: { x: 0, y: 0, z },
  axis: UP,
  ref: EAST,
  length,
});

/** A trunk of `segments` stacked discs, tapering from `r0` at the base to `r1` at `top`. */
function trunk(r0: number, r1: number, top: number, segments: number): TreePart[] {
  const h = top / segments;
  return Array.from({ length: segments }, (_, i) => disc("trunk", r0 + ((r1 - r0) * (i + 0.5)) / segments, i * h, h));
}

const CROWN_LAYERS = 10;

/** An ellipsoid or a cone of stacked discs from `z0` to `z1`, `radius` at its widest. */
function stacked(shape: "round" | "conical", radius: number, z0: number, z1: number): TreePart[] {
  const h = (z1 - z0) / CROWN_LAYERS;
  return Array.from({ length: CROWN_LAYERS }, (_, i) => {
    const t = (i + 0.5) / CROWN_LAYERS; // 0 at the crown's bottom, 1 at its top
    const r = shape === "round" ? radius * Math.sqrt(1 - (2 * t - 1) ** 2) : radius * (1 - 0.95 * t);
    return disc("crown", Math.max(r, radius * 0.05), z0 + i * h, h);
  });
}

/** One arching frond: segments rising then drooping outward from `from` at azimuth `theta`. */
function frond(from: Vec3, theta: number, reach: number, angles: readonly number[], width: number): TreePart[] {
  const sumCos = angles.reduce((s, a) => s + Math.cos(rad(a)), 0);
  const seg = reach / sumCos;
  const ref: Vec3 = { x: -Math.sin(theta), y: Math.cos(theta), z: 0 };
  let at = from;
  return angles.map((a, i) => {
    const phi = rad(a);
    const axis: Vec3 = { x: Math.cos(phi) * Math.cos(theta), y: Math.cos(phi) * Math.sin(theta), z: Math.sin(phi) };
    const part: TreePart = {
      role: "frond",
      profile: { kind: "rect", width: width * (1 - 0.6 * (i / angles.length)), thick: 30 },
      origin: at,
      axis,
      ref,
      length: seg,
    };
    at = { x: at.x + axis.x * seg, y: at.y + axis.y * seg, z: at.z + axis.z * seg };
    return part;
  });
}

/** Two tiers of fronds round the trunk's top, and a bulb where they join. */
function palmCrown(t: Pick<Tree, "trunkDiameter" | "trunkHeight" | "canopyDiameter">): TreePart[] {
  const from: Vec3 = { x: 0, y: 0, z: t.trunkHeight };
  const reach = t.canopyDiameter / 2;
  const width = t.canopyDiameter * 0.09;
  const parts: TreePart[] = [
    disc("bulb", t.trunkDiameter * 0.9, t.trunkHeight - t.trunkDiameter * 0.6, t.trunkDiameter * 1.2),
  ];
  const N = 9;
  for (let i = 0; i < N; i++) {
    parts.push(...frond(from, (2 * Math.PI * i) / N, reach, [50, 28, 4, -22, -50], width));
    parts.push(...frond(from, (2 * Math.PI * (i + 0.5)) / N, reach * 0.85, [22, 0, -28, -58], width));
  }
  return parts;
}

/**
 * A cabbage palm (Cordyline): a straight trunk that forks, and limbs that lean outward to a tip at
 * `trunkHeight`, each tip carrying a rosette of long narrow leaves that spread upward and outward.
 */
function cordyline(t: Pick<Tree, "trunkDiameter" | "trunkHeight" | "canopyDiameter">): TreePart[] {
  const r = t.trunkDiameter / 2;
  const R = t.canopyDiameter / 2;
  const bladeLen = R * 0.5;
  const fork = t.trunkHeight * 0.4;
  const rise = t.trunkHeight - fork;
  const parts: TreePart[] = [];
  for (let i = 0; i < 2; i++) parts.push(disc("trunk", r * (1 - 0.1 * i), (i * fork) / 2, fork / 2));
  // Three limbs of one height, spread round the trunk, and a fourth, nearly upright, a little taller.
  const limbs = [
    { az: 20, lean: 1.0, taller: 1 },
    { az: 140, lean: 1.0, taller: 1 },
    { az: 260, lean: 1.0, taller: 1 },
    { az: 80, lean: 0.15, taller: 1.3 },
  ];
  const outward = Math.atan((R - bladeLen) / rise);
  const bladeRings: { angles: number[]; count: number; scale: number }[] = [
    { angles: [40, 12, -22, -55], count: 14, scale: 1 },
    { angles: [15, -18, -52, -78], count: 22, scale: 1.1 },
    { angles: [-5, -42, -70, -85], count: 20, scale: 1 },
  ];
  limbs.forEach((limb, k) => {
    const az = rad(limb.az);
    const tilt = outward * limb.lean;
    const axis: Vec3 = { x: Math.sin(tilt) * Math.cos(az), y: Math.sin(tilt) * Math.sin(az), z: Math.cos(tilt) };
    const ref: Vec3 = { x: -Math.sin(az), y: Math.cos(az), z: 0 };
    const length = (rise * limb.taller) / Math.cos(tilt);
    let at: Vec3 = { x: 0, y: 0, z: fork };
    for (let s = 0; s < 2; s++) {
      parts.push({
        role: "trunk",
        profile: { kind: "circle", radius: r * (0.75 - 0.2 * s) },
        origin: at,
        axis,
        ref,
        length: length / 2,
      });
      at = { x: at.x + (axis.x * length) / 2, y: at.y + (axis.y * length) / 2, z: at.z + (axis.z * length) / 2 };
    }
    bladeRings.forEach((ring, j) => {
      for (let b = 0; b < ring.count; b++) {
        const theta = (2 * Math.PI * (b + ((j * 0.37 + k * 0.21) % 1))) / ring.count;
        parts.push(...frond(at, theta, bladeLen * ring.scale * 0.95, ring.angles, 170));
      }
    });
  });
  return parts;
}

/** The trunk and crown of a tree as extruded parts. */
export function treeParts(
  t: Pick<Tree, "form" | "trunkDiameter" | "trunkHeight" | "height" | "canopyDiameter">,
): TreePart[] {
  const r = t.trunkDiameter / 2;
  const R = t.canopyDiameter / 2;
  const form: TreeForm = t.form;
  if (form === "cordyline") return cordyline(t);
  if (form === "palm") return [...trunk(r, r * 0.7, t.trunkHeight, 8), ...palmCrown(t)];
  const mid = (t.trunkHeight + t.height) / 2;
  return [...trunk(r, r, form === "round" ? mid : t.trunkHeight, 4), ...stacked(form, R, t.trunkHeight, t.height)];
}

export const treeBase = (t: Pick<Tree, "elevationOffset">): number => t.elevationOffset ?? 0;

/** A part's volume, mm³. */
export const treePartVolume = (p: TreePart): number =>
  (p.profile.kind === "circle" ? Math.PI * p.profile.radius ** 2 : p.profile.width * p.profile.thick) * p.length;

/** The crown's outline in plan, as a regular polygon round `at`, counter-clockwise. */
export function treeFootprint(t: Pick<Tree, "at" | "canopyDiameter">): Vec[] {
  const R = t.canopyDiameter / 2;
  return Array.from({ length: 16 }, (_, i) => {
    const a = (2 * Math.PI * i) / 16;
    return v(t.at.x + R * Math.cos(a), t.at.y + R * Math.sin(a));
  });
}

export interface TreeGeometry {
  base: number;
  parts: TreePart[];
  volume: number;
}

export function treeGeometry(t: Tree): TreeGeometry {
  const parts = treeParts(t);
  return { base: treeBase(t), parts, volume: parts.reduce((s, p) => s + treePartVolume(p), 0) };
}
