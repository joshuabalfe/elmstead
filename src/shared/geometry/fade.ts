/**
 * How much of a faded context model remains at a point (openspec change elm-102-fade-out-terrace): a context reference's
 * `fade` is a line in the referencing model's plan, from `from` (everything as solid as any context) to `to` (nothing at
 * all). The viewer does the same sum in its shader; this is the reference the shader's is tested against.
 */
import type { ContextFade } from "../schema/schema.js";

/**
 * The fraction of a context model's usual opacity left at plan point (x, y) mm: 1 at and before `from`, 0 at and beyond `to`,
 * and a smoothstep between, so both ends meet what is around them without a kink. The point is projected onto the line.
 */
export function fadeFactor(fade: ContextFade, x: number, y: number): number {
  const dx = fade.to.x - fade.from.x;
  const dy = fade.to.y - fade.from.y;
  const along = ((x - fade.from.x) * dx + (y - fade.from.y) * dy) / (dx * dx + dy * dy);
  const t = Math.min(1, Math.max(0, along));
  return 1 - t * t * (3 - 2 * t);
}
