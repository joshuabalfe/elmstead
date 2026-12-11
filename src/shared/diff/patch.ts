/**
 * A revision's diff as a patch. `applyDiff` puts a revision's changes on a model, `composeRevisions`
 * stacks several in order and reports where they clash, and `geometryChanged` lists what a revision
 * redraws: the diff's ids plus the hosts of its changed openings, because the writer voids a wall for
 * each opening and so the wall's drawn geometry differs while its own JSON does not. Pure, so the
 * viewer and its tests share it.
 */
import { STOREY_COLLECTIONS } from "../schema/kinds.js";
import { idNodes, type IdNode, type IdPlace } from "../schema/ids.js";
import type { BuildingModel } from "../schema/schema.js";
import { diffModels, type ModelDiff } from "./index.js";

const STOREY_ARRAYS = new Set<string>(STOREY_COLLECTIONS);

/** The nodes of a model that a diff lists: elements with a place, and storeys. */
const compared = (model: BuildingModel): Map<string, IdNode> => {
  const nodes = new Map<string, IdNode>();
  for (const n of idNodes(model))
    if ((n.kind === "storey" || "place" in n) && !nodes.has(n.element.id)) nodes.set(n.element.id, n);
  return nodes;
};

const listed = (diff: ModelDiff): string[] => [...diff.added, ...diff.changed, ...diff.removed].map((e) => e.id);

/** The roof each roof plane belongs to, in a model. */
function roofOfPlane(model: BuildingModel): Map<string, string> {
  const out = new Map<string, string>();
  for (const n of idNodes(model)) if (n.kind === "roof") for (const p of n.element.planes) out.set(p.id, n.element.id);
  return out;
}

/** The id of the wall or roof an opening cuts, or undefined for any other node. */
function hostOf(n: IdNode, roofs: Map<string, string>): string | undefined {
  switch (n.kind) {
    case "door":
    case "window":
      return n.element.wallId;
    case "roof window":
      return roofs.get(n.element.roofPlaneId);
    case "dormer":
      return roofs.get(n.element.roofPlaneId);
    default:
      return undefined;
  }
}

/**
 * Each host (wall or roof) of a door, window, roof window or dormer the diff lists, with those openings'
 * ids: in either model, since a moved opening changes both its old and new host.
 */
function hostsOfListed(base: BuildingModel, revision: BuildingModel, diff: ModelDiff): Map<string, string[]> {
  const before = compared(base);
  const after = compared(revision);
  const beforeRoofs = roofOfPlane(base);
  const afterRoofs = roofOfPlane(revision);
  const out = new Map<string, string[]>();
  for (const id of listed(diff)) {
    const was = before.get(id);
    const now = after.get(id);
    for (const host of [was && hostOf(was, beforeRoofs), now && hostOf(now, afterRoofs)]) {
      if (host === undefined || !(before.has(host) || after.has(host))) continue;
      const openings = out.get(host) ?? [];
      if (!openings.includes(id)) openings.push(id);
      out.set(host, openings);
    }
  }
  return out;
}

/**
 * The ids whose drawn geometry differs between `base` and `revision`: every id the diff lists, and the
 * host (wall or roof) of each door, window, roof window or dormer it lists. A host the diff does not list
 * is in this set only, so the diff's lists and counts are unchanged.
 */
export function geometryChanged(
  base: BuildingModel,
  revision: BuildingModel,
  diff: ModelDiff = diffModels(base, revision),
): Set<string> {
  return new Set([...listed(diff), ...hostsOfListed(base, revision, diff).keys()]);
}

/** The array a place is in, creating the components or storey collection when it is missing. */
function arrayAt(model: BuildingModel, place: IdPlace): unknown[] {
  if ("storey" in place) {
    const storey = model.storeys.find((s) => s.id === place.storey);
    if (!storey) throw new Error(`storey ${place.storey} is not in the model`);
    return ((storey as Record<string, unknown>)[place.collection] ??= []) as unknown[];
  }
  const components = (model.components ??= { doors: [], windows: [] });
  return components[place.collection] as unknown[];
}

/** Take the element with an id out of a model, wherever it is; true when it was there. */
function take(model: BuildingModel, id: string): boolean {
  const node = compared(model).get(id);
  if (!node || !("place" in node)) return false;
  arrayAt(model, node.place).splice(node.place.index, 1);
  return true;
}

/** Put a value where `revision` has the element with this id, replacing an element with that id. */
function put(model: BuildingModel, revisionNode: IdNode): void {
  if (revisionNode.kind === "storey") {
    const target = model.storeys.find((s) => s.id === revisionNode.element.id);
    if (!target) return;
    for (const [key, value] of Object.entries(revisionNode.element))
      if (!STOREY_ARRAYS.has(key)) (target as Record<string, unknown>)[key] = structuredClone(value);
    return;
  }
  if (!("place" in revisionNode)) return;
  const current = compared(model).get(revisionNode.element.id);
  const value = structuredClone(revisionNode.element);
  if (
    current &&
    "place" in current &&
    JSON.stringify(current.place.collection) === JSON.stringify(revisionNode.place.collection) &&
    ("storey" in current.place ? current.place.storey : "") ===
      ("storey" in revisionNode.place ? revisionNode.place.storey : "")
  ) {
    arrayAt(model, current.place)[current.place.index] = value;
    return;
  }
  take(model, revisionNode.element.id);
  arrayAt(model, revisionNode.place).push(value);
}

/**
 * `base` with `diff` applied, where `diff` is what `revision` adds, changes and removes against it:
 * each added or changed element takes the revision's value, in its storey, and each removed one goes.
 * Tolerant of a base that already differs, so patches stack: an element already there is replaced and one
 * already gone is left. `base` is not changed.
 */
export function applyDiff(base: BuildingModel, revision: BuildingModel, diff: ModelDiff): BuildingModel {
  const out = structuredClone(base);
  const there = compared(revision);
  for (const e of diff.removed) take(out, e.id);
  for (const e of [...diff.changed, ...diff.added]) {
    const node = there.get(e.id);
    if (node) put(out, node);
  }
  return out;
}

/** An id two applied revisions both list, differently, with the layers' names in order. */
export interface Clash {
  id: string;
  layers: string[];
}

/** One revision in a stack: its name and its built model. */
export interface Layer {
  name: string;
  model: BuildingModel;
}

export interface Composition {
  /** The base with every layer's patch applied in order; the last layer's own fields (site, building) win. */
  model: BuildingModel;
  clashes: Clash[];
  /**
   * The layer that draws each id a layer redraws: the last one to list it or its opening. A removed id is
   * null. An id no layer redraws is not here, and is drawn from the base.
   */
  owners: Map<string, string | null>;
}

/**
 * Stack `layers` on `base`, each as its diff against `base`, in order. A later layer wins an id. An id two
 * layers both redraw is a clash unless they redraw it the same way: the same value, and the same
 * openings changed in it.
 */
export function composeRevisions(base: BuildingModel, layers: readonly Layer[]): Composition {
  let model = structuredClone(base);
  const owners = new Map<string, string | null>();
  const seen = new Map<string, { layer: string; value: string }>();
  const clashes = new Map<string, Clash>();
  for (const layer of layers) {
    const diff = diffModels(base, layer.model);
    const hosts = hostsOfListed(base, layer.model, diff);
    const geometry = new Set([...listed(diff), ...hosts.keys()]);
    const there = compared(layer.model);
    const removed = new Set(diff.removed.map((e) => e.id));
    const own = new Set(listed(diff));
    const valueOf = (id: string) => (removed.has(id) ? "removed" : JSON.stringify(there.get(id)?.element));
    for (const id of geometry) {
      // What this layer does to the id: its own value, if listed, and which openings in it it changes. The
      // openings' own values clash on their own, and the host follows whichever layer wins them.
      const value = JSON.stringify([own.has(id) ? valueOf(id) : null, [...(hosts.get(id) ?? [])].sort()]);
      const prev = seen.get(id);
      if (prev && prev.value !== value) {
        const clash = clashes.get(id) ?? { id, layers: [prev.layer] };
        clash.layers.push(layer.name);
        clashes.set(id, clash);
      }
      seen.set(id, { layer: layer.name, value });
      owners.set(id, removed.has(id) ? null : layer.name);
    }
    model = applyDiff(model, layer.model, diff);
  }
  const last = layers.at(-1)?.model;
  if (last) {
    model.project = structuredClone(last.project);
    model.site = structuredClone(last.site);
    model.building = structuredClone(last.building);
  }
  return { model, clashes: [...clashes.values()], owners };
}

/**
 * The element that owns each id with no place of its own: a stair's flights, landings and winders, and a
 * roof's planes, which are drawn and redrawn with their stair or roof. Other ids are not in the map.
 */
export function ownersOf(model: BuildingModel): Map<string, string> {
  const out = new Map<string, string>();
  let parent: string | undefined;
  for (const n of idNodes(model)) {
    if ("place" in n) parent = n.element.id;
    else if (n.kind === "storey") parent = undefined;
    else if (parent !== undefined && "storey" in n) out.set(n.element.id, parent);
  }
  return out;
}
