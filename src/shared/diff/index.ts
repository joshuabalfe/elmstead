/**
 * A revision's diff against its base: what it adds, removes and changes, element by element, matched
 * by the ids the two models share. Pure, so the CLI and the viewer use the same function.
 */
import { idNodes, STOREY_COLLECTIONS, type IdNode } from "../schema/ids.js";
import type { BuildingModel } from "../schema/schema.js";

/** One listed element: its id, its kind as `idNodes` names it, and the storey it is on (none for a component). */
export interface DiffEntry {
  id: string;
  kind: string;
  storey?: string;
}

export interface ModelDiff {
  /** In the revision only, in the revision's order. */
  added: DiffEntry[];
  /** In the base only, in the base's order. */
  removed: DiffEntry[];
  /** In both but different, in the revision's order. */
  changed: DiffEntry[];
}

export type DiffStatus = keyof ModelDiff;

const STOREY_ARRAYS = new Set<string>(STOREY_COLLECTIONS);

/** What is compared of a node: its JSON, a storey's without its element arrays, so only its own fields count. */
function signature(n: IdNode): string {
  if (n.kind !== "storey") return JSON.stringify(n.element);
  return JSON.stringify(Object.fromEntries(Object.entries(n.element).filter(([key]) => !STOREY_ARRAYS.has(key))));
}

const entry = (n: IdNode): DiffEntry => ({
  id: n.element.id,
  kind: n.kind,
  ...("storey" in n ? { storey: n.storey } : {}),
});

/**
 * The compared nodes of a model in model order, by id; the first of a duplicated id (checkIds
 * reports it). Every placed node is an element, and a storey is compared by its own fields; the
 * project, site, building and a stair's segments are not compared on their own.
 */
function compared(model: BuildingModel): Map<string, IdNode> {
  const nodes = new Map<string, IdNode>();
  for (const n of idNodes(model))
    if ((n.kind === "storey" || "place" in n) && !nodes.has(n.element.id)) nodes.set(n.element.id, n);
  return nodes;
}

type Compared = ReturnType<typeof compared>;

/**
 * An opening, roof window or dormer is changed when its host or its component is, though its own JSON is
 * identical: either moves or reshapes it. Planes are compared within their roof, so a roof window's host
 * change is its roof's.
 */
function propagateToOpenings(after: Compared, addedIds: ReadonlySet<string>, changedIds: Set<string>): void {
  const roofOfPlane = new Map<string, string>();
  for (const n of after.values())
    if (n.kind === "roof") for (const p of n.element.planes) roofOfPlane.set(p.id, n.element.id);
  for (const [id, n] of after) {
    if (
      (n.kind !== "door" && n.kind !== "window" && n.kind !== "roof window" && n.kind !== "dormer") ||
      addedIds.has(id) ||
      changedIds.has(id)
    )
      continue;
    const component = n.kind === "dormer" ? n.element.window.componentId : n.element.componentId;
    const host =
      n.kind === "roof window" || n.kind === "dormer" ? roofOfPlane.get(n.element.roofPlaneId) : n.element.wallId;
    if (
      (host !== undefined && changedIds.has(host)) ||
      (component !== undefined && (changedIds.has(component) || addedIds.has(component)))
    )
      changedIds.add(id);
  }
}

/**
 * A recess is placed along its host wall as an opening is, so it is changed when the wall is. And it is
 * part of the wall's body, which is all the viewer can paint (an unfilled opening has no mesh), so adding,
 * removing, moving or reshaping one changes the wall too. The two directions are one-way and in this order:
 * run it after `propagateToOpenings`, whose windows and doors a recess does not move.
 */
function propagateRecesses(
  before: Compared,
  after: Compared,
  addedIds: ReadonlySet<string>,
  changedIds: Set<string>,
): void {
  for (const [id, n] of after)
    if (n.kind === "recess" && !addedIds.has(id) && changedIds.has(n.element.wallId)) changedIds.add(id);
  const markWallChanged = (wallId: string) => {
    if (after.has(wallId) && !addedIds.has(wallId)) changedIds.add(wallId);
  };
  for (const [id, n] of after) {
    if (n.kind !== "recess" || !(addedIds.has(id) || changedIds.has(id))) continue;
    markWallChanged(n.element.wallId);
    const was = before.get(id);
    if (was?.kind === "recess") markWallChanged(was.element.wallId);
  }
  for (const [id, n] of before) if (n.kind === "recess" && !after.has(id)) markWallChanged(n.element.wallId);
}

/**
 * The diff of `revision` against `base`. An element is changed when its JSON differs or it moved to
 * another storey. An opening is also changed when its component is changed or added, or its host
 * wall is changed: either moves or reshapes it without touching its own JSON (an opening is placed by
 * `offsetAlongWall` from its wall's start). A recess follows its wall the same way, and its wall is
 * also changed when a recess on it is added, removed or changed.
 */
export function diffModels(base: BuildingModel, revision: BuildingModel): ModelDiff {
  const before = compared(base);
  const after = compared(revision);
  const changedIds = new Set<string>();
  for (const [id, n] of after) {
    const was = before.get(id);
    if (!was) continue;
    const moved = "storey" in n && "storey" in was && n.kind !== "storey" && n.storey !== was.storey;
    if (moved || signature(n) !== signature(was)) changedIds.add(id);
  }
  const addedIds = new Set([...after.keys()].filter((id) => !before.has(id)));
  propagateToOpenings(after, addedIds, changedIds);
  propagateRecesses(before, after, addedIds, changedIds);
  return {
    added: [...after.values()].filter((n) => addedIds.has(n.element.id)).map(entry),
    removed: [...before.values()].filter((n) => !after.has(n.element.id)).map(entry),
    changed: [...after.values()].filter((n) => changedIds.has(n.element.id)).map(entry),
  };
}
