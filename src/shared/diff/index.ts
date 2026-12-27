/**
 * A revision's diff against its base: what it adds, removes and changes, element by element, matched
 * by the ids the two models share. Pure, so the CLI and the viewer use the same function.
 */
import { idNodes, STOREY_COLLECTIONS, type IdNode } from "../schema/ids.js";
import type { BuildingModel } from "../schema/schema.js";
import { drawnHostOf, hostOf, roofOfPlane, type Host } from "./hosts.js";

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
 * What places things on a roof plane, by plane id, over every roof of a model: its JSON without its
 * outline. A roof window or dormer is placed in the plane's frame (eaves, eaves height, pitch and
 * thickness), which the outline does not enter: cutting or growing the outline moves nothing on it.
 */
function planeFrameJson(nodes: Compared): Map<string, string> {
  const out = new Map<string, string>();
  for (const n of nodes.values())
    if (n.kind === "roof")
      for (const { outline: _outline, ...frame } of n.element.planes) out.set(frame.id, JSON.stringify(frame));
  return out;
}

/**
 * The walls whose only change is their end sliding along their own line. Everything hosted on a wall is
 * placed by `offsetAlongWall` from the wall's start, so a wall that keeps its start, its direction and every
 * other field does not move them. Any other change to the wall, a turned end included, does.
 */
function slidWalls(before: Compared, after: Compared, changedIds: ReadonlySet<string>): Set<string> {
  const out = new Set<string>();
  for (const id of changedIds) {
    const was = before.get(id);
    const now = after.get(id);
    if (was?.kind !== "wall" || now?.kind !== "wall") continue;
    const { end: wasEnd, ...wasRest } = was.element;
    const { end: nowEnd, ...nowRest } = now.element;
    if (JSON.stringify(wasRest) !== JSON.stringify(nowRest)) continue;
    const start = now.element.start;
    const [ax, ay, bx, by] = [wasEnd.x - start.x, wasEnd.y - start.y, nowEnd.x - start.x, nowEnd.y - start.y];
    if (ax * by - ay * bx === 0 && ax * bx + ay * by > 0) out.add(id);
  }
  return out;
}

/** The component that shapes a node: an opening's, or a dormer's window's; undefined for any other node. */
function componentOf(n: IdNode): string | undefined {
  switch (n.kind) {
    case "door":
    case "window":
    case "roof window":
      return n.element.componentId;
    case "dormer":
      return n.element.window.componentId;
    default:
      return undefined;
  }
}

/**
 * A hosted element (see the kind table's `host`) is changed when its host moved, though its own JSON is
 * identical. A wall moves what is on it unless it only slid its end along its line, as everything on it is
 * measured from its start. A roof plane moves what is on it when its frame changed or the base lacks it: what
 * is on it is placed in the frame, so another plane of the same roof, or the plane's outline, moves nothing.
 * An opening or dormer is also changed when its component is changed or added, which reshapes it. Run before
 * `propagateToBodies`: a wall changed only because a recess in it changed moves nothing on it.
 */
function propagateToHosted(
  before: Compared,
  after: Compared,
  addedIds: ReadonlySet<string>,
  changedIds: Set<string>,
  slid: ReadonlySet<string>,
): void {
  const wasFrames = planeFrameJson(before);
  const planeMoved = new Set<string>();
  for (const [id, frame] of planeFrameJson(after)) if (wasFrames.get(id) !== frame) planeMoved.add(id);
  // What moved before this pass: it adds only hosted elements, and no host is itself hosted.
  const wallMoved = new Set([...changedIds].filter((id) => !slid.has(id)));
  const moved = (host: Host) => ("wallId" in host ? wallMoved.has(host.wallId) : planeMoved.has(host.roofPlaneId));
  for (const [id, n] of after) {
    if (addedIds.has(id) || changedIds.has(id)) continue;
    const host = hostOf(n);
    const component = componentOf(n);
    if ((host && moved(host)) || (component !== undefined && (changedIds.has(component) || addedIds.has(component))))
      changedIds.add(id);
  }
}

/**
 * A hosted element that is part of its host's body (a recess) changes the host when it is added, removed or
 * changed, in the model it is in and the one it was in: the host's body is what changes, and it is all the
 * viewer can paint (an unfilled void has no mesh). One-way: the host changed this way moves nothing on it.
 */
function propagateToBodies(
  base: BuildingModel,
  revision: BuildingModel,
  before: Compared,
  after: Compared,
  addedIds: ReadonlySet<string>,
  changedIds: Set<string>,
): void {
  const beforeRoofs = roofOfPlane(base);
  const afterRoofs = roofOfPlane(revision);
  const mark = (n: IdNode, roofs: ReadonlyMap<string, string>) => {
    if (hostOf(n)?.part !== "body") return;
    const host = drawnHostOf(n, roofs);
    if (host !== undefined && after.has(host) && !addedIds.has(host)) changedIds.add(host);
  };
  for (const [id, n] of after) {
    if (!(addedIds.has(id) || changedIds.has(id))) continue;
    mark(n, afterRoofs);
    const was = before.get(id);
    if (was) mark(was, beforeRoofs);
  }
  for (const [id, n] of before) if (!after.has(id)) mark(n, beforeRoofs);
}

/**
 * The diff of `revision` against `base`. An element is changed when its JSON differs or it moved to
 * another storey. A hosted element (an opening, recess, canopy, surround, roof window or dormer) is also
 * changed when its host moved, and an opening or dormer when its component is changed or added: either
 * moves or reshapes it without touching its own JSON. A wall is also changed when a recess on it is
 * added, removed or changed.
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
  const slid = slidWalls(before, after, changedIds);
  propagateToHosted(before, after, addedIds, changedIds, slid);
  propagateToBodies(base, revision, before, after, addedIds, changedIds);
  return {
    added: [...after.values()].filter((n) => addedIds.has(n.element.id)).map(entry),
    removed: [...before.values()].filter((n) => !after.has(n.element.id)).map(entry),
    changed: [...after.values()].filter((n) => changedIds.has(n.element.id)).map(entry),
  };
}
