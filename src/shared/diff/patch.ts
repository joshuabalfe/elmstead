/**
 * A revision's diff as a patch. `applyDiff` puts a revision's changes on a model, `composeRevisions`
 * stacks several in order and reports where they clash, and `geometryChanged` lists what a revision
 * redraws: the diff's ids plus the hosts of its changed openings and recesses, because the writer voids a
 * wall for each opening and builds each recess into it, so the wall's drawn geometry differs while its own
 * JSON does not. Pure, so the viewer and its tests share it.
 */
import { STOREY_COLLECTIONS } from "../schema/kinds.js";
import { idNodes, type IdNode, type IdPlace } from "../schema/ids.js";
import type { BuildingModel } from "../schema/schema.js";
import { drawnHostOf, hostOf, roofOfPlane } from "./hosts.js";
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

/**
 * The wall or roof whose drawn geometry includes a node: the host it is cut from or part of the body of (a
 * door, window, recess, roof window or dormer), or undefined for any other node. A canopy or surround is
 * drawn on its own, so its wall's geometry does not change with it.
 */
function pictureHostOf(n: IdNode, roofs: ReadonlyMap<string, string>): string | undefined {
  const part = hostOf(n)?.part;
  return part === "cut" || part === "body" ? drawnHostOf(n, roofs) : undefined;
}

/**
 * Each host (wall or roof) whose drawn geometry includes an element the diff lists (see `pictureHostOf`), with
 * those elements' ids: in either model, since a moved opening changes both its old and new host.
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
    for (const host of [was && pictureHostOf(was, beforeRoofs), now && pictureHostOf(now, afterRoofs)]) {
      if (host === undefined || !(before.has(host) || after.has(host))) continue;
      const hostedIds = out.get(host) ?? [];
      if (!hostedIds.includes(id)) hostedIds.push(id);
      out.set(host, hostedIds);
    }
  }
  return out;
}

/**
 * The ids whose drawn geometry differs between `base` and `revision`: every id the diff lists, and the
 * host (wall or roof) whose geometry includes each element it lists (see `pictureHostOf`). A host the diff does
 * not list is in this set only, so the diff's lists and counts are unchanged.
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

/** An id two applied revisions both change in a way that cannot both stand, with the layers' names in order. */
export interface Clash {
  id: string;
  layers: string[];
  /** The fields they change differently; empty when one removes the element another changes or both add it differently. */
  fields: string[];
  /** The layer whose version stands: the last, or for an element one removes and another changes, the one that removes it. */
  winner: string;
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
   * The layer that draws each id a layer redraws: the last one to list it or an element cut from it or part
   * of its body. A removed id is null. An id no layer redraws is not here, and is drawn from the base.
   */
  owners: Map<string, string | null>;
  /**
   * The ids whose composed geometry is in no single layer's model: elements two layers changed in different
   * fields, and hosts whose own change and the elements cut from them or part of their body come from
   * different layers, and elements on a host that another layer moved. They need a model written
   * from `model`; every other id is drawn from its owner's.
   */
  merged: Set<string>;
}

/** JSON with every object's keys in order, so two equal values compare equal however they were built. */
const stable = (value: unknown): string =>
  JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : v,
  );

/** The compared fields of an element: all of them, but for a storey only its own (not its element arrays). */
const fieldsOf = (n: IdNode): Record<string, unknown> =>
  Object.fromEntries(Object.entries(n.element).filter(([key]) => n.kind !== "storey" || !STOREY_ARRAYS.has(key)));

/**
 * Merge two changes to one element against what it was: a field only one changed takes that change, a field
 * both changed to the same value is kept, and a field both changed differently takes `later`'s value and is
 * named in `fields`. Each field is one value, so a point or an outline is never merged inside.
 */
function mergeElement(was: IdNode, earlier: IdNode, later: IdNode): { node: IdNode; fields: string[] } {
  const b = fieldsOf(was);
  const e = fieldsOf(earlier);
  const l = fieldsOf(later);
  const out: Record<string, unknown> = {};
  const fields: string[] = [];
  for (const key of new Set([...Object.keys(l), ...Object.keys(e), ...Object.keys(b)])) {
    const changedByEarlier = stable(e[key]) !== stable(b[key]);
    const changedByLater = stable(l[key]) !== stable(b[key]);
    if (changedByEarlier && changedByLater && stable(e[key]) !== stable(l[key])) fields.push(key);
    const value = changedByLater ? l[key] : changedByEarlier ? e[key] : b[key];
    if (value !== undefined) out[key] = structuredClone(value);
  }
  // A storey's arrays are not merged here: `put` leaves them to the element changes.
  const rest =
    later.kind === "storey"
      ? Object.fromEntries(Object.entries(later.element).filter(([k]) => STOREY_ARRAYS.has(k)))
      : {};
  return { node: { ...later, element: { ...rest, ...out } } as IdNode, fields };
}

/** What the stack has done to one id so far. */
interface Held {
  /** The element as it stands, "removed", or undefined when only elements hosted on it were changed. */
  node: IdNode | "removed" | undefined;
  /** Every element cut from it or part of its body (see `pictureHostOf`) that a layer changed. */
  hosted: Set<string>;
  /** The layers that changed the element itself. */
  ownLayers: string[];
  /** The layer that removed it, once it is removed: the one a later change to it loses to. */
  removedBy?: string;
  /** The last layer to touch it, whose own picture of it the result is compared with. */
  last: Map<string, IdNode>;
  /** The roof each roof plane belongs to in that layer, to find the host of an element on a plane. */
  lastRoofs: ReadonlyMap<string, string>;
  touched: number;
}

/**
 * Stack `layers` on `base`, each as its diff against `base`, in order. Where two layers change an element,
 * the changes are merged field by field against the base. A field two layers change differently, an element
 * one changes and another removes (it goes), or an element both add differently, is a clash, and the later
 * layer wins it.
 */
export function composeRevisions(base: BuildingModel, layers: readonly Layer[]): Composition {
  let model = structuredClone(base);
  const owners = new Map<string, string | null>();
  const held = new Map<string, Held>();
  const clashes = new Map<string, Clash>();
  const before = compared(base);
  const clash = (id: string, layerNames: string[], fields: string[], winner = layerNames.at(-1)!) => {
    const found = clashes.get(id) ?? { id, layers: [], fields: [], winner };
    found.winner = winner;
    found.layers = [...new Set([...found.layers, ...layerNames])];
    found.fields = [...new Set([...found.fields, ...fields])].sort();
    clashes.set(id, found);
  };
  for (const layer of layers) {
    const diff = diffModels(base, layer.model);
    const hosts = hostsOfListed(base, layer.model, diff);
    const own = new Set(listed(diff));
    const removed = new Set(diff.removed.map((e) => e.id));
    const there = compared(layer.model);
    const thereRoofs = roofOfPlane(layer.model);
    for (const id of new Set([...own, ...hosts.keys()])) {
      const now: IdNode | "removed" | undefined = removed.has(id) ? "removed" : own.has(id) ? there.get(id) : undefined;
      const hostedIds = [...(hosts.get(id) ?? [])].sort();
      const prior = held.get(id);
      if (!prior) {
        held.set(id, {
          node: now,
          hosted: new Set(hostedIds),
          ownLayers: now ? [layer.name] : [],
          ...(now === "removed" ? { removedBy: layer.name } : {}),
          last: there,
          lastRoofs: thereRoofs,
          touched: 1,
        });
        owners.set(id, now === "removed" ? null : layer.name);
        continue;
      }
      let result = now ?? prior.node;
      if (now && prior.node) {
        if (now === "removed" || prior.node === "removed") {
          result = "removed";
          if (now !== prior.node) {
            const remover = now === "removed" ? layer.name : prior.removedBy!;
            clash(id, [...prior.ownLayers, layer.name], [], remover);
          }
          prior.removedBy ??= layer.name;
        } else {
          const was = before.get(id);
          if (!was) {
            if (stable(prior.node.element) !== stable(now.element)) clash(id, [...prior.ownLayers, layer.name], []);
            result = now;
          } else {
            const merged = mergeElement(was, prior.node, now);
            if (merged.fields.length) clash(id, [...prior.ownLayers, layer.name], merged.fields);
            result = merged.node;
          }
        }
      }
      prior.node = result;
      for (const hostedId of hostedIds) prior.hosted.add(hostedId);
      if (now) prior.ownLayers.push(layer.name);
      prior.last = there;
      prior.lastRoofs = thereRoofs;
      prior.touched++;
      owners.set(id, result === "removed" ? null : layer.name);
    }
    // Apply what this layer listed, as it now stands after merging with the layers before it.
    for (const id of removed) take(model, id);
    for (const id of own) {
      const result = held.get(id)?.node;
      if (result === "removed" || !result) continue;
      if (!removed.has(id)) put(model, result);
    }
  }
  // Drawn from the last layer's model unless the composed model differs from it in the element, in an
  // element a layer changed on it (the picture of a wall includes the openings cut from it and the recesses in
  // it), or in the host it stands on (a hosted element is placed from its wall or roof plane, so it is drawn
  // where that is).
  const merged = new Set<string>();
  const composed = compared(model);
  const composedRoofs = roofOfPlane(model);
  const picture = (nodes: Map<string, IdNode>, ids: string[]) =>
    stable(
      ids.map((i) => {
        const n = nodes.get(i);
        return n ? fieldsOf(n) : null;
      }),
    );
  /** The ids a picture of `id` holds: it, the elements a layer changed on it, and the host it stands on. */
  const pictured = (id: string, h: Held): string[] => {
    const out = [id, ...[...h.hosted].sort()];
    const here = composed.get(id);
    const there = h.last.get(id);
    for (const host of [here && drawnHostOf(here, composedRoofs), there && drawnHostOf(there, h.lastRoofs)])
      if (host !== undefined && !out.includes(host)) out.push(host);
    return out;
  };
  for (const [id, h] of held)
    if (h.touched > 1 && h.node !== "removed") {
      const ids = pictured(id, h);
      if (picture(composed, ids) !== picture(h.last, ids)) merged.add(id);
    }
  const last = layers.at(-1)?.model;
  if (last) {
    model.project = structuredClone(last.project);
    model.site = structuredClone(last.site);
    model.building = structuredClone(last.building);
  }
  return { model, clashes: [...clashes.values()], owners, merged };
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
