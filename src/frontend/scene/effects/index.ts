/**
 * The registry of style effects. `plan` and `ifc` are not effects: they are material patches in
 * `../style.ts`. To finish a style, edit its own file here; to add one, add its id to
 * `lib/view-style.ts`, write `effects/<id>.ts` exporting a `StyleEffectFactory`, and add a line below.
 */
import type { StyleId } from "../../lib/view-style.js";
import { createBlueprintEffect } from "./blueprint.js";
import { createDrawingShadeEffect, createDrawingWashEffect } from "./measured.js";
import { createSketchEffect } from "./sketch.js";
import type { StyleEffect, StyleEffectFactory } from "./types.js";

export const EFFECTS: Partial<Record<StyleId, StyleEffectFactory>> = {
  blueprint: createBlueprintEffect,
  sketch: createSketchEffect,
  "drawing-wash": createDrawingWashEffect,
  "drawing-shade": createDrawingShadeEffect,
};

/** A fresh effect for a style, or null for one that has none (`plan`, `ifc`). */
export function createEffect(id: StyleId): StyleEffect | null {
  return EFFECTS[id]?.() ?? null;
}

export type { EffectContext, MaterialKind, StyleEffect, StyleEffectFactory } from "./types.js";
export { chainShaderPatch } from "./patch.js";
