/**
 * The rules of the storey section sweep, apart from the scene so which units a floor change shows,
 * how high its plane must reach, which units fade in or out and how an ease advances can be tested
 * without a browser. A unit is a storey, or one storey's roofs apart from it (`roofUnit`).
 */
import type { Storey } from "../../shared/schema/schema.js";
import { drawnRoofs, roofTop, roofUnit, storeysLowestFirst, storeySectionTop } from "./storeys.js";

/** A thing a floor change shows or hides, and the height (scene m) the section plane must clear to show it. */
export interface SweepUnit {
  id: string;
  /** The storey it belongs to. */
  storey: string;
  /** True for a storey's roofs, false for the storey. */
  roof: boolean;
  /** The height the section plane must clear: the storey's drawn envelope, downpipes left out. */
  top: number;
}

/** Every storey, lowest first, then each roofed storey's roofs. */
export function sweepUnits(model: { storeys: readonly Storey[] }): SweepUnit[] {
  const ordered = storeysLowestFirst(model);
  const byId = new Map(ordered.map((s) => [s.id, s]));
  return [
    ...ordered.map((s) => ({ id: s.id, storey: s.id, roof: false, top: storeySectionTop(s, byId) })),
    ...ordered
      .filter((s) => (s.roofs ?? []).length)
      .map((s) => ({ id: roofUnit(s.id), storey: s.id, roof: true, top: roofTop(s) })),
  ];
}

/** The units the selection shows: the shown storeys and the roofs drawn with them. */
export function targetUnits(
  model: { storeys: readonly Storey[] },
  isShown: (id: string) => boolean,
  roofNotch: boolean,
): Set<string> {
  return new Set([
    ...storeysLowestFirst(model)
      .filter((s) => isShown(s.id))
      .map((s) => s.id),
    ...[...drawnRoofs(model, isShown, roofNotch)].map(roofUnit),
  ]);
}

/** The height the section plane rests at to show `ids`: the highest of their tops, plus `margin`. */
export function sweepHeight(
  units: readonly Pick<SweepUnit, "id" | "top">[],
  ids: ReadonlySet<string>,
  margin: number,
): number {
  return Math.max(0, ...units.filter((u) => ids.has(u.id)).map((u) => u.top)) + margin;
}

/**
 * Split a model's items among the storeys that own them. `items` are each item's local id with the
 * key it carries (its Tag, or its Name for a space), `owner` maps an element id to its storey, and
 * items whose key is a roof plane or roof window (`roofParts`) are the storey's roofs, not the storey.
 * Items that name no model element are left out of the storeys. `furnishings` collects every item
 * whose key is a furnishing (`furnitureIds`), whatever storey it is on, so hiding furniture can find
 * them apart from the rest.
 */
export function assignItems(
  items: Iterable<readonly [number, string | undefined]>,
  owner: ReadonlyMap<string, string>,
  roofParts: ReadonlySet<string>,
  furnitureIds: ReadonlySet<string>,
  roofItemIds?: ReadonlySet<number>,
): { byStorey: Map<string, number[]>; roofsByStorey: Map<string, number[]>; furnishings: Set<number> } {
  const byStorey = new Map<string, number[]>();
  const roofsByStorey = new Map<string, number[]>();
  const furnishings = new Set<number>();
  for (const [localId, key] of items) {
    if (key && furnitureIds.has(key)) furnishings.add(localId);
    const storey = key ? owner.get(key) : undefined;
    if (!storey) continue;
    const into = roofParts.has(key!) || roofItemIds?.has(localId) ? roofsByStorey : byStorey;
    into.set(storey, [...(into.get(storey) ?? []), localId]);
  }
  return { byStorey, roofsByStorey, furnishings };
}

/** A unit a retarget must act on: whether the selection now shows it, and whether it is already moving. */
export interface Transition {
  id: string;
  inTarget: boolean;
  /** True when a motion is already fading it, so it is only pointed the other way. */
  moving: boolean;
}

/**
 * The units a retarget acts on. A unit already moving is always pointed at where it now belongs; any
 * other acts only if the selection changes whether it is shown, so units that stay as they are are left alone.
 */
export function planTransitions(
  unitIds: readonly string[],
  moving: ReadonlySet<string>,
  shown: ReadonlySet<string>,
  target: ReadonlySet<string>,
): Transition[] {
  return unitIds.flatMap((id) => {
    const inTarget = target.has(id);
    return moving.has(id) || inTarget !== shown.has(id) ? [{ id, inTarget, moving: moving.has(id) }] : [];
  });
}

/** Whether two sets hold the same ids. */
export const sameSet = (a: ReadonlySet<string>, b: ReadonlySet<string>): boolean =>
  a.size === b.size && [...a].every((id) => b.has(id));

/** Whether a floor change sweeps; snapshots, Diff and reduced motion apply it at once. */
export const shouldSweep = (o: {
  animate: boolean;
  snapshot: boolean;
  diff: boolean;
  reducedMotion: boolean;
}): boolean => o.animate && !o.snapshot && !o.diff && !o.reducedMotion;

/** How far an exponential ease with time constant `tauMs` goes in a frame of `dtMs`, a long frame counting as `maxFrameMs`. */
export function easeFactor(dtMs: number, tauMs: number, maxFrameMs = 64): number {
  return 1 - Math.exp(-Math.min(maxFrameMs, Math.max(0, dtMs)) / tauMs);
}

/** One ease step of `value` toward `target` by `k`, landing on `target` once within `epsilon`. */
export function easeToward(value: number, target: number, k: number, epsilon: number): number {
  const next = value + (target - value) * k;
  return Math.abs(target - next) < epsilon ? target : next;
}
