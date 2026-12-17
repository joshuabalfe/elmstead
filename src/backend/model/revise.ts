/**
 * Revisions: a model written as edits on another. `revise(base, edits)` returns a new model and never
 * changes `base`. Every edit names ids, so a revision fails loudly when its base changes under it.
 */
import type { z } from "zod";
import { idNodes, RevisionError, type IdNode, type IdPlace } from "../../shared/schema/ids.js";
import {
  COMPONENT_COLLECTIONS,
  COMPONENT_KINDS,
  STOREY_COLLECTIONS,
  STOREY_KINDS,
  type ComponentCollection,
  type StoreyCollection,
} from "../../shared/schema/kinds.js";
import type {
  BuildingModel,
  Components,
  Door,
  Furnishing,
  Opening,
  Room,
  Slab,
  Storey,
  Wall,
  Window,
} from "../../shared/schema/schema.js";

/** What `addTo` puts on a storey, by collection. */
export type StoreyAdditions = { [K in StoreyCollection]?: NonNullable<Storey[K]> };
/** An element or component that `replace` puts in the place of the one with its id. */
export type Replacement = NonNullable<Storey[StoreyCollection]>[number] | Components[ComponentCollection][number];

export type Edit =
  | { op: "remove"; ids: string[] }
  | { op: "replace"; elements: Replacement[] }
  | { op: "update"; id: string; fn: (current: Replacement) => Replacement }
  | { op: "addTo"; storey: string; elements: StoreyAdditions }
  | { op: "addComponents"; components: Partial<Components> };

type Ref = string | { id: string };
const idOf = (r: Ref): string => (typeof r === "string" ? r : r.id);

/** Remove elements or components by id. What depends on them (a removed wall's openings) is not removed. */
export const remove = (...refs: Ref[]): Edit => ({ op: "remove", ids: refs.map(idOf) });
/** Put each element or component in the place of the one with the same id. */
export const replace = (...elements: Replacement[]): Edit => ({ op: "replace", elements });
/**
 * Change an element or component from its value in the model being revised: `fn` gets a copy of it,
 * with every earlier edit applied (for a nested revision, as its parent has it), and returns its
 * replacement, which keeps the id and is checked as `replace` checks one. Annotate `fn`'s parameter
 * to get the element's fields: `update("room-bed2", (r: Room) => ({ ...r, name: "Bathroom" }))`.
 */
export const update = <T extends Replacement = Replacement>(ref: Ref, fn: (current: T) => T): Edit => ({
  op: "update",
  id: idOf(ref),
  fn: fn as unknown as (current: Replacement) => Replacement,
});
/** Add elements to a storey, by collection: `addTo("storey-ground", { walls: [...], openings: [...] })`. */
export const addTo = (storey: Ref, elements: StoreyAdditions): Edit => ({
  op: "addTo",
  storey: idOf(storey),
  elements,
});
/** Add door and window components. */
export const addComponents = (components: Partial<Components>): Edit => ({ op: "addComponents", components });

const SCHEMAS: Record<StoreyCollection | ComponentCollection, z.ZodType> = Object.fromEntries([
  ...STOREY_COLLECTIONS.map((collection) => [collection, STOREY_KINDS[collection].schema] as const),
  ...COMPONENT_COLLECTIONS.map((collection) => [collection, COMPONENT_KINDS[collection].schema] as const),
]);

/** The value, checked against what its collection holds; `verb` says what was being done with it. */
function accepted(
  collection: StoreyCollection | ComponentCollection,
  value: unknown,
  id: string,
  verb: string,
): unknown {
  const r = SCHEMAS[collection].safeParse(value);
  if (!r.success) {
    const detail = r.error.issues.map((i) => `${i.path.join(".") || "value"}: ${i.message}`).join("; ");
    throw new RevisionError(id, `cannot ${verb}: not a valid ${collection} entry (${detail})`);
  }
  return structuredClone(value);
}

/** The model's node for an id; the first, if the id is used twice (checkIds reports that). */
const nodeOf = (model: BuildingModel, id: string): IdNode | undefined =>
  idNodes(model).find((n) => n.element.id === id);

/** Where the element or component with an id lives, or why it cannot be edited. */
function editable(model: BuildingModel, id: string, verb: string): IdPlace {
  const node = nodeOf(model, id);
  if (!node) throw new RevisionError(id, `cannot ${verb} ${id}: it is not in the model`);
  if (node.kind === "storey") throw new RevisionError(id, `cannot ${verb} ${id}: revisions cannot change storeys`);
  if (node.kind === "context model")
    throw new RevisionError(id, `cannot ${verb} ${id}: context is not edited by revisions`);
  if (!("place" in node))
    throw new RevisionError(
      id,
      `cannot ${verb} ${id}: a ${node.kind} is not edited on its own${node.kind.startsWith("stair ") ? "; replace its stair" : ""}`,
    );
  return node.place;
}

/** The array a place is in. */
function arrayOf(model: BuildingModel, place: IdPlace): unknown[] {
  if ("storey" in place) return model.storeys.find((s) => s.id === place.storey)![place.collection]!;
  return model.components![place.collection];
}

/** Each added element is in the model before the next is checked, so this also catches a repeat within one edit. */
function assertNew(model: BuildingModel, id: string): void {
  if (nodeOf(model, id)) throw new RevisionError(id, `cannot add ${id}: the id is already in the model`);
}

/**
 * What an update's function returns for `current`. An error it throws is tied to the id, as the
 * update's own errors are, unless it is already a RevisionError (a lookup's, naming its own id).
 */
function applied(
  id: string,
  fn: (current: Replacement) => Replacement,
  current: Replacement,
): { id?: unknown } | undefined {
  let next: unknown;
  try {
    next = fn(current);
  } catch (e) {
    if (e instanceof RevisionError) throw e;
    throw new RevisionError(
      id,
      `cannot update ${id}: its function threw: ${e instanceof Error ? e.message : String(e)}`,
      { cause: e },
    );
  }
  if (typeof (next as { then?: unknown } | undefined)?.then === "function") {
    // Its rejection, if it has one, would otherwise go unhandled once this error is reported.
    Promise.resolve(next).catch(() => {});
    throw new RevisionError(
      id,
      `cannot update ${id}: the function returned a promise; an update's function cannot be async`,
    );
  }
  return next as { id?: unknown } | undefined;
}

/** A new model: `base` with the edits applied in order. `base` is not changed. */
export function revise(base: BuildingModel, edits: readonly Edit[]): BuildingModel {
  const model = structuredClone(base);
  for (const edit of edits) {
    switch (edit.op) {
      case "remove":
        for (const id of edit.ids) {
          const place = editable(model, id, "remove");
          arrayOf(model, place).splice(place.index, 1);
        }
        break;
      case "replace":
        for (const element of edit.elements) {
          const place = editable(model, element.id, "replace");
          arrayOf(model, place)[place.index] = accepted(place.collection, element, element.id, `replace ${element.id}`);
        }
        break;
      case "update": {
        const place = editable(model, edit.id, "update");
        const list = arrayOf(model, place);
        const next = applied(edit.id, edit.fn, structuredClone(list[place.index]) as Replacement);
        if (next?.id !== edit.id)
          throw new RevisionError(
            edit.id,
            `cannot update ${edit.id}: the update returned ${next?.id === undefined ? "no id" : `the id ${String(next.id)}`}; an update keeps the id`,
          );
        list[place.index] = accepted(place.collection, next, edit.id, `update ${edit.id}`);
        break;
      }
      case "addTo": {
        const storey = model.storeys.find((s) => s.id === edit.storey);
        if (!storey)
          throw new RevisionError(edit.storey, `cannot add to ${edit.storey}: it is not a storey of the model`);
        for (const [collection, elements] of Object.entries(edit.elements) as [StoreyCollection, { id: string }[]][]) {
          for (const element of elements) {
            assertNew(model, element.id);
            const list = (storey[collection] ??= []) as unknown[];
            list.push(accepted(collection, element, element.id, `add ${element.id} to ${collection}`));
          }
        }
        break;
      }
      case "addComponents": {
        const components = (model.components ??= { doors: [], windows: [] });
        for (const [collection, list] of Object.entries(edit.components) as [ComponentCollection, { id: string }[]][]) {
          for (const c of list) {
            assertNew(model, c.id);
            (components[collection] as unknown[]).push(accepted(collection, c, c.id, `add ${c.id} to ${collection}`));
          }
        }
        break;
      }
    }
  }
  return model;
}

// ── Lookups, for reading what a revision changes from the model it revises ──────────────────────
// Each returns the model's own value, not a copy. The model is a module export shared with every
// other importer, so spread a result into a new value; never change it in place. The results are
// typed read-only, so assigning to a field does not compile; a nested value (an outline, a point) is not.

/** The storey with an id. Throws a RevisionError naming the id if the model has none. */
export function storeyOf(model: BuildingModel, id: string): Readonly<Storey> {
  const storey = model.storeys.find((s) => s.id === id);
  if (!storey) throw new RevisionError(id, `${id} is not a storey of the model`);
  return storey;
}

/** The element with an id in a collection of any storey; `what` names the kind in the error. */
function elementOf<K extends StoreyCollection>(
  model: BuildingModel,
  collection: K,
  id: string,
  what: string,
): NonNullable<Storey[K]>[number] {
  for (const storey of model.storeys) {
    const found = (storey[collection] as { id: string }[] | undefined)?.find((e) => e.id === id);
    if (found) return found as NonNullable<Storey[K]>[number];
  }
  throw new RevisionError(id, `${id} is not ${what} of the model`);
}

/** The wall with an id, on any storey. Throws a RevisionError naming the id if there is none. */
export const wallOf = (model: BuildingModel, id: string): Readonly<Wall> => elementOf(model, "walls", id, "a wall");
/** The room with an id, on any storey. Throws a RevisionError naming the id if there is none. */
export const roomOf = (model: BuildingModel, id: string): Readonly<Room> => elementOf(model, "rooms", id, "a room");
/** The slab with an id, on any storey. Throws a RevisionError naming the id if there is none. */
export const slabOf = (model: BuildingModel, id: string): Readonly<Slab> => elementOf(model, "slabs", id, "a slab");
/** The furnishing with an id, on any storey. Throws a RevisionError naming the id if there is none. */
export const furnishingOf = (model: BuildingModel, id: string): Readonly<Furnishing> =>
  elementOf(model, "furnishings", id, "a furnishing");
/** The opening (door, window or roof window) with an id. Throws a RevisionError naming the id if there is none. */
export const openingOf = (model: BuildingModel, id: string): Readonly<Opening> =>
  elementOf(model, "openings", id, "an opening");

/** The opening with an id, checked to be of `kind`. */
function openingOfKind<K extends Opening["kind"]>(
  model: BuildingModel,
  id: string,
  kind: K,
): Extract<Opening, { kind: K }> {
  const o = elementOf(model, "openings", id, `a ${kind}`);
  if (o.kind !== kind) throw new RevisionError(id, `${id} is a ${o.kind}, not a ${kind}`);
  return o as Extract<Opening, { kind: K }>;
}

/** The door (or doorway) with an id. Throws a RevisionError naming the id if there is none, or it is another kind. */
export const doorOf = (model: BuildingModel, id: string): Readonly<Door> => openingOfKind(model, id, "door");
/** The window with an id. Throws a RevisionError naming the id if there is none, or it is another kind. */
export const windowOf = (model: BuildingModel, id: string): Readonly<Window> => openingOfKind(model, id, "window");
