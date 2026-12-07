/** Storey ordering, selection and height, apart from the viewer so they can be tested without a browser. */
import { furnishingGeometry } from "../../shared/geometry/furnishing.js";
import { beamTop } from "../../shared/geometry/beam.js";
import { planeTop } from "../../shared/geometry/roof.js";
import { dormerTop, dormerWallTop } from "../../shared/geometry/dormer.js";
import { downpipeTop } from "../../shared/geometry/downpipe.js";
import { gutterTop } from "../../shared/geometry/gutter.js";
import { trussTop } from "../../shared/geometry/truss.js";
import { wallHeight } from "../../shared/geometry/wall.js";
import { isRoofWindow, isWallOpening } from "../../shared/schema/openings.js";
import type { Storey } from "../../shared/schema/schema.js";

/** The model's storeys, lowest first: the selector's order and a cumulative choice's order. */
export function storeysLowestFirst<S extends { elevation: number }>(model: { storeys: readonly S[] }): S[] {
  return [...model.storeys].sort((a, b) => a.elevation - b.elevation);
}

/** Whether `ids` is every storey up to one floor: the shape the selector writes to `?storeys=`. */
export function isStoreyPrefix(ids: readonly string[], ordered: readonly { id: string }[]): boolean {
  const selected = new Set(ids);
  return ordered.every((s, i) => selected.has(s.id) === i < ids.length);
}

/**
 * The height (scene m) any of a storey's elements reaches. A storey with no walls, such as the
 * street level, is topped by its railings and furnishings; a stair climbs to the storey above. Roofs
 * are left out: they are drawn apart from their storey (see `drawnRoofs`), and `roofTop` is their
 * height. A dormer's walls and window are storey elements, so their height counts; its roof slab
 * goes with the roof.
 */
export function storeyTop(storey: Storey, byId: Map<string, Storey>): number {
  let top = storey.elevation + Math.max(0, ...storey.walls.map((w) => wallHeight(w)));
  for (const o of storey.openings.filter(isWallOpening))
    top = Math.max(top, storey.elevation + o.sillHeight + o.height);
  for (const slab of storey.slabs) top = Math.max(top, storey.elevation + slab.elevationOffset);
  for (const r of storey.railings ?? [])
    top = Math.max(top, storey.elevation + Math.max(r.startBase ?? 0, r.endBase ?? 0) + r.height);
  for (const b of storey.beams ?? []) top = Math.max(top, storey.elevation + beamTop(b));
  for (const t of storey.trusses ?? []) top = Math.max(top, storey.elevation + trussTop(t));
  for (const g of storey.gutters ?? []) top = Math.max(top, storey.elevation + gutterTop(g));
  for (const d of storey.downpipes ?? []) top = Math.max(top, storey.elevation + downpipeTop(d));
  for (const f of storey.furnishings ?? []) {
    const g = furnishingGeometry(f);
    top = Math.max(top, storey.elevation + g.base + g.size.height);
  }
  const planes = (storey.roofs ?? []).flatMap((r) => r.planes);
  for (const d of storey.dormers ?? []) {
    const plane = planes.find((p) => p.id === d.roofPlaneId);
    if (plane) top = Math.max(top, storey.elevation + dormerWallTop(d, plane));
  }
  for (const st of storey.stairs ?? []) top = Math.max(top, byId.get(st.toStoreyId)?.elevation ?? storey.elevation);
  return top / 1000;
}

/** The storey selector's notch above the topmost storey, for a model with a roof. Not a valid id, so no storey can clash. */
export const ROOF_NOTCH = "@roof";

/** Whether a model has any roof, and so a Roof notch. */
export const hasRoofs = (model: { storeys: readonly Storey[] }): boolean =>
  model.storeys.some((s) => (s.roofs ?? []).length > 0);

/**
 * The notch above (+1) or below (-1) the one the selector is on, the Roof notch above the topmost
 * storey. The selector is on the Roof notch when `roofChosen`, and otherwise on the highest shown
 * storey (a custom selection steps from its highest storey). Undefined at either end, with no
 * storey shown, or in a model with no storeys.
 */
export function neighbourNotch(
  model: { storeys: readonly Storey[] },
  direction: 1 | -1,
  roofChosen: boolean,
  isShown: (id: string) => boolean,
): string | undefined {
  const notches = [...storeysLowestFirst(model).map((s) => s.id), ...(hasRoofs(model) ? [ROOF_NOTCH] : [])];
  const current =
    roofChosen && hasRoofs(model)
      ? notches.length - 1
      : notches.reduce((found, id, i) => (id !== ROOF_NOTCH && isShown(id) ? i : found), -1);
  return current < 0 ? undefined : notches[current + direction];
}

/**
 * The storeys whose roofs are drawn. A roof sits above its storey's ceiling, so it is drawn when its
 * storey is shown and either the Roof notch is chosen or a storey above it is shown: the main roof
 * only on the Roof notch, an outrigger's roof once the selection reaches the storey above it.
 */
export function drawnRoofs(
  model: { storeys: readonly Storey[] },
  isShown: (id: string) => boolean,
  roofNotch: boolean,
): Set<string> {
  return new Set(
    model.storeys.filter((s) => (s.roofs ?? []).length && roofsShown(model, s.id, isShown, roofNotch)).map((s) => s.id),
  );
}

/** Whether a storey's roofs would be drawn, by the rule in `drawnRoofs`, whether or not it has any. */
export function roofsShown(
  model: { storeys: readonly Storey[] },
  storey: string,
  isShown: (id: string) => boolean,
  roofNotch: boolean,
): boolean {
  const s = model.storeys.find((t) => t.id === storey);
  if (!s || !isShown(s.id)) return false;
  return roofNotch || model.storeys.some((t) => t.elevation > s.elevation && isShown(t.id));
}

/**
 * What the viewer shows and hides together: a storey, or one storey's roofs apart from it, keyed
 * `roof:<storey>`, because a roof's visibility can change while its storey stays shown.
 */
export const roofUnit = (storey: string): string => `roof:${storey}`;

/**
 * The ids the viewer treats as roof parts for Diff and fly-to: every roof plane, roof window and
 * dormer. Base visibility splits a dormer by part: its walls and window go with the storey and its
 * roof slab with the roof (see `storey-motion.ts`).
 */
export function roofPartIds(model: { storeys: readonly Storey[] }): Set<string> {
  return new Set(
    model.storeys.flatMap((s) => [
      ...(s.roofs ?? []).flatMap((r) => r.planes.map((p) => p.id)),
      ...s.openings.filter(isRoofWindow).map((w) => w.id),
      ...(s.dormers ?? []).map((d) => d.id),
    ]),
  );
}

/** Each element id's unit for Diff and fly-to: its storey, or `roof:<storey>` for a roof plane, roof window or dormer. */
export function unitIndex(model: { storeys: readonly Storey[] }, storeyOf: Map<string, string>): Map<string, string> {
  const parts = roofPartIds(model);
  return new Map([...storeyOf].map(([id, storey]) => [id, parts.has(id) ? roofUnit(storey) : storey]));
}

/** Every furnishing's id in a model: the elements the **Furniture** switch hides. */
export function furnishingIds(model: {
  storeys: readonly { furnishings?: readonly { id: string }[] | undefined }[];
}): Set<string> {
  return new Set(model.storeys.flatMap((s) => (s.furnishings ?? []).map((f) => f.id)));
}

/** Whether a unit is shown: a storey by the selection, a storey's roofs by `roofsShown`. */
export function unitShown(
  model: { storeys: readonly Storey[] },
  unit: string,
  isShown: (id: string) => boolean,
  roofNotch: boolean,
): boolean {
  return unit.startsWith("roof:") ? roofsShown(model, unit.slice(5), isShown, roofNotch) : isShown(unit);
}

/**
 * The storeys whose plan annotations (room labels, dimensions and constraints) the viewer draws:
 * each shown storey with no shown storey above it. So a floor choice reads as that floor's plan,
 * and no lower floor's annotations draw. Storeys that share the highest shown elevation all draw.
 */
export function labelledStoreys<S extends { id: string; elevation: number }>(
  model: { storeys: readonly S[] },
  isShown: (id: string) => boolean,
): Set<string> {
  const shown = model.storeys.filter((s) => isShown(s.id));
  return new Set(shown.filter((s) => !shown.some((t) => t.elevation > s.elevation)).map((s) => s.id));
}

/** What one storey's annotations do: its dimensions and constraints draw, and its text labels draw. */
export interface AnnotationVisibility {
  drawings: boolean;
  text: boolean;
}

/**
 * Which of each storey's annotations draw. The dimension lines and constraints follow the storey
 * rule in `labelledStoreys`. The room and furnishing labels are billboards that are not depth-tested,
 * so the roof no longer hides them and a walker would see every room's through the walls: they hide
 * as well while their storey's roof is drawn and in first-person mode.
 */
export function annotationVisibility(
  model: { storeys: readonly Storey[] },
  isShown: (id: string) => boolean,
  roofNotch: boolean,
  walking: boolean,
): Map<string, AnnotationVisibility> {
  const labelled = labelledStoreys(model, isShown);
  return new Map(
    model.storeys.map((s) => {
      const drawings = labelled.has(s.id);
      const covered = (s.roofs ?? []).length > 0 && roofsShown(model, s.id, isShown, roofNotch);
      return [s.id, { drawings, text: drawings && !covered && !walking }];
    }),
  );
}

/** The height (scene m) a storey's roofs and dormers reach, or its floor when it has neither. */
export function roofTop(storey: Storey): number {
  const planes = (storey.roofs ?? []).flatMap((r) => r.planes);
  const dormers = (storey.dormers ?? []).flatMap((d) => {
    const plane = planes.find((p) => p.id === d.roofPlaneId);
    return plane ? [dormerTop(d, plane)] : [];
  });
  return (storey.elevation + Math.max(0, ...planes.map((p) => planeTop(p)), ...dormers)) / 1000;
}

/**
 * Read `?storeys=` against the model's storeys: the ids it names that the model has, in the URL's
 * order, or null (every storey) when it names none or the model is unknown, plus a status-line note
 * for each id the model lacks.
 */
export function parseStoreysParam(
  raw: string | null,
  model: { storeys: readonly { id: string }[] } | null,
): { shown: string[] | null; note: string } {
  if (!model || !raw) return { shown: null, note: "" };
  const ids = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const known = ids.filter((id) => model.storeys.some((s) => s.id === id));
  const unknown = ids.filter((id) => !known.includes(id));
  return {
    shown: known.length ? known : null,
    note: unknown.length ? ` · no storey ${unknown.map((u) => `"${u}"`).join(", ")}, showing all` : "",
  };
}

/** The storey selector: a notch per storey, lowest first, and the Roof notch above them for a roofed model. */
export interface StoreySelector {
  options: { value: string; text: string }[];
  /** True for a model with a single notch, where there is nothing to choose. */
  disabled: boolean;
  /** The notch the selection reaches, as an index into `options`. */
  index: number;
  /** True when the URL asked for a set no single notch describes. */
  custom: boolean;
}

/**
 * What the selector shows for the shown storeys (`shown`, null for all) and whether the Roof notch is
 * chosen. It points at the highest shown storey, or at the Roof notch when that is chosen with every
 * storey shown. A list of storeys that is not a floor's prefix, or any list with the Roof notch's
 * roofs (`?roof=1&storeys=`), reads as custom until a notch is chosen.
 */
export function storeySelector(
  model: { storeys: readonly Storey[] } | null,
  shown: readonly string[] | null,
  roofChosen: boolean,
): StoreySelector {
  const ordered = model ? storeysLowestFirst(model) : [];
  const roofs = model !== null && hasRoofs(model);
  const options = [
    ...ordered.map((s) => ({ value: s.id, text: s.name })),
    ...(roofs ? [{ value: ROOF_NOTCH, text: "Roof" }] : []),
  ];
  const visible = new Set(shown ?? ordered.map((s) => s.id));
  const index =
    roofs && roofChosen && shown === null
      ? ordered.length
      : Math.max(
          ordered.reduce((found, s, i) => (visible.has(s.id) ? i : found), -1),
          0,
        );
  if (options.length < 2) return { options, disabled: true, index, custom: false };
  const custom = shown !== null && (!isStoreyPrefix(shown, ordered) || (roofs && roofChosen));
  return { options, disabled: false, index, custom };
}

/** The elevation (mm) of the lowest shown storey, or of the lowest storey when none is shown. */
export function lowestShownElevation(
  model: { storeys: readonly { id: string; elevation: number }[] },
  isShown: (id: string) => boolean,
): number {
  const shown = model.storeys.filter((s) => isShown(s.id));
  return (shown.length ? shown : model.storeys).reduce((a, b) => (b.elevation < a.elevation ? b : a)).elevation;
}

/**
 * What choosing a change in the Changes panel must switch to, so it can be seen: the Roof notch for a
 * roof change whose roofs are hidden (a roofless model has no such notch, so the change's storey
 * instead), the change's storey when that is hidden, and nothing when it is already visible.
 * `roofChange` says whether the change is a roof or one of its parts, from the model that has it.
 */
export function notchToReveal(
  model: { storeys: readonly Storey[] } | null,
  storey: string,
  roofChange: boolean,
  isShown: (id: string) => boolean,
  roofNotch: boolean,
): string | undefined {
  if (roofChange && model && !roofsShown(model, storey, isShown, roofNotch)) {
    if (hasRoofs(model)) return ROOF_NOTCH;
    return isShown(storey) ? undefined : storey;
  }
  return isShown(storey) ? undefined : storey;
}

/**
 * Whether a change id is a roof or one of its parts (a plane, a roof window or a dormer) in `model`, and the
 * model ids its picture is tagged with: a roof's planes, or the id itself.
 */
export function roofChangeOf(
  model: { storeys: readonly Storey[] } | null | undefined,
  id: string,
): { roofChange: boolean; tags: string[] } {
  const roof = model?.storeys.flatMap((s) => s.roofs ?? []).find((r) => r.id === id);
  return {
    roofChange: roof !== undefined || (!!model && roofPartIds(model).has(id)),
    tags: roof ? roof.planes.map((p) => p.id) : [id],
  };
}
