// Every id-bearing node in a model, for the id check, the constraint index and revisions.
import {
  COMPONENT_COLLECTIONS,
  COMPONENT_KINDS,
  STOREY_COLLECTIONS,
  STOREY_KINDS,
  type ComponentCollection,
  type KindEntry,
  type StoreyCollection,
} from "./kinds.js";
import type {
  Beam,
  BuildingModel,
  Chimney,
  Canopy,
  ContextModel,
  Surround,
  Door,
  DoorComponent,
  Dormer,
  Downpipe,
  Furnishing,
  Tree,
  Gutter,
  Railing,
  Recess,
  Roof,
  RoofPlane,
  Room,
  Site,
  Slab,
  Stair,
  StairFlight,
  StairLanding,
  StairWinder,
  Storey,
  Truss,
  Wall,
  RoofWindow,
  Window,
  WindowComponent,
} from "./schema.js";

export {
  COMPONENT_COLLECTIONS,
  COMPONENT_KINDS,
  STOREY_COLLECTIONS,
  STOREY_KINDS,
  type ComponentCollection,
  type StoreyCollection,
} from "./kinds.js";

/**
 * Where a node lives, for anything that edits a model by id: an element in one of a storey's arrays,
 * or a component in one of the component arrays. The project, site, building, storeys, stair
 * segments and roof planes have no place: they are not edited on their own.
 */
export type IdPlace =
  { storey: string; collection: StoreyCollection; index: number } | { collection: ComponentCollection; index: number };

/** A node on a storey, with that storey's id. */
type OnStorey<K extends string, E> = { kind: K; element: E; storey: string };
/** A node in one of the model's arrays, with where it is. */
type Placed = { place: IdPlace };

/** Every id-bearing node, tagged with its kind; the kinds that live on a storey carry its id. */
export type IdNode =
  | { kind: "project"; element: BuildingModel["project"] }
  | { kind: "site"; element: Site }
  | { kind: "building"; element: BuildingModel["building"] }
  | ({ kind: "door component"; element: DoorComponent } & Placed)
  | ({ kind: "window component"; element: WindowComponent } & Placed)
  | OnStorey<"storey", Storey>
  | (OnStorey<"wall", Wall> & Placed)
  | (OnStorey<"door", Door> & Placed)
  | (OnStorey<"window", Window> & Placed)
  | (OnStorey<"roof window", RoofWindow> & Placed)
  | (OnStorey<"recess", Recess> & Placed)
  | (OnStorey<"slab", Slab> & Placed)
  | (OnStorey<"room", Room> & Placed)
  | (OnStorey<"stair", Stair> & Placed)
  | OnStorey<"stair flight", StairFlight>
  | OnStorey<"stair landing", StairLanding>
  | OnStorey<"stair winder", StairWinder>
  | (OnStorey<"railing", Railing> & Placed)
  | (OnStorey<"beam", Beam> & Placed)
  | (OnStorey<"truss", Truss> & Placed)
  | (OnStorey<"gutter", Gutter> & Placed)
  | (OnStorey<"downpipe", Downpipe> & Placed)
  | (OnStorey<"chimney", Chimney> & Placed)
  | (OnStorey<"canopy", Canopy> & Placed)
  | (OnStorey<"surround", Surround> & Placed)
  | (OnStorey<"furnishing", Furnishing> & Placed)
  | (OnStorey<"tree", Tree> & Placed)
  | (OnStorey<"roof", Roof> & Placed)
  | OnStorey<"roof plane", RoofPlane>
  | (OnStorey<"dormer", Dormer> & Placed)
  // A reference to another model lives outside every storey and is not edited on its own.
  | { kind: "context model"; element: ContextModel };

/** The kinds of node that live on a storey. */
export type StoreyKind = Extract<IdNode, { storey: string }>["kind"];

/** Every id-bearing node in model order, components last. Ids are not checked for uniqueness here. */
export function idNodes(model: BuildingModel): IdNode[] {
  const nodes: IdNode[] = [
    { kind: "project", element: model.project },
    { kind: "site", element: model.site },
    { kind: "building", element: model.building },
  ];
  for (const s of model.storeys) {
    const storey = s.id;
    nodes.push({ kind: "storey", element: s, storey });
    for (const collection of STOREY_COLLECTIONS) {
      // The table's `satisfies` clause pairs each collection with its own schema and kind, but indexing it by a
      // union of collections loses that pairing, so the entry and its elements are read as one loosely typed kind.
      const entry = STOREY_KINDS[collection] as KindEntry<any>;
      const elements = (s[collection] ?? []) as { id: string }[];
      elements.forEach((element, index) => {
        // The node's kind and element come from the same table entry, so they match; the compiler cannot see it.
        nodes.push({ kind: entry.kind(element), element, storey, place: { storey, collection, index } } as IdNode);
        for (const child of entry.children?.(element) ?? []) nodes.push({ ...child, storey } as IdNode);
      });
    }
  }
  for (const collection of COMPONENT_COLLECTIONS) {
    // As for storeys: the pairing of collection and entry is lost by indexing with a union.
    const entry = COMPONENT_KINDS[collection] as KindEntry<any>;
    const elements = (model.components?.[collection] ?? []) as { id: string }[];
    elements.forEach((element, index) =>
      // Kind and element come from the same entry, so they match; the compiler cannot see it.
      nodes.push({ kind: entry.kind(element), element, place: { collection, index } } as IdNode),
    );
  }
  for (const element of model.context ?? []) nodes.push({ kind: "context model", element });
  return nodes;
}

/** A revision edit, to a model or to its constraints, that cannot be applied. `id` is what it names. */
export class RevisionError extends Error {
  constructor(
    readonly id: string,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}
