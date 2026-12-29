/**
 * The element-kind table: one entry per storey collection and component collection. The id walk,
 * revision validation, the diff and the viewer's storey ownership all read this table, so a new
 * collection cannot be handled by one and silently missed by another. Each entry also records the
 * host its elements are placed on, which the diff, the patch and the changed parts read.
 */
import type { z } from "zod";
import type { IdNode } from "./ids.js";
import {
  BeamSchema,
  CanopySchema,
  ChimneySchema,
  SurroundSchema,
  DoorComponentSchema,
  DormerSchema,
  DownpipeSchema,
  FurnishingSchema,
  TreeSchema,
  GutterSchema,
  OpeningSchema,
  RailingSchema,
  RecessSchema,
  RoofSchema,
  RoomSchema,
  SlabSchema,
  StairSchema,
  TrussSchema,
  WallSchema,
  WindowComponentSchema,
  type BuildingModel,
  type Canopy,
  type Dormer,
  type Opening,
  type Recess,
  type Roof,
  type Stair,
  type Storey,
  type Surround,
} from "./schema.js";

/** Every array-valued field of `T`, optional or not. */
type ArrayKeys<T> = { [K in keyof T]-?: NonNullable<T[K]> extends readonly unknown[] ? K : never }[keyof T];

/** The arrays of id-bearing elements on a storey, derived from the schema's `Storey`. */
export type StoreyArrayKey = ArrayKeys<Storey>;
/** The arrays of components, under `components`. */
export type ComponentArrayKey = ArrayKeys<NonNullable<BuildingModel["components"]>>;

/** A nested id-bearing element: walked as its own node, but not placed, edited or compared on its own. */
export interface ElementChild {
  kind: IdNode["kind"];
  element: { id: string };
}

/**
 * How a hosted element enters its host's drawn geometry: `cut` from it (a door, a window, a roof window, a
 * dormer: the writer voids the host for it), part of its `body` (a recess, built into the wall's own solid),
 * or drawn `apart`, as an element of its own beside it (a canopy, a surround).
 */
export type HostPart = "cut" | "body" | "apart";

/**
 * The element an element is placed on, by id, and how it enters that host's geometry. An element on a wall is
 * measured along it from its start; one on a roof plane is placed in the plane's frame. A host is one or the
 * other, never both: every reader tells them apart by `"wallId" in host`.
 */
export type Host =
  { wallId: string; roofPlaneId?: never; part: HostPart } | { roofPlaneId: string; wallId?: never; part: HostPart };

export interface KindEntry<E extends { id: string }> {
  schema: z.ZodType<E>;
  /** The node kind an element yields; openings yield `door` or `window`. */
  kind: (element: E) => IdNode["kind"];
  /** Nested id-bearing elements, walked directly after their parent: a stair's segments, a roof's planes. */
  children?: (element: E) => ElementChild[];
  /**
   * The wall or roof plane an element is placed on, or null for a kind placed on its own. Required, so a new
   * kind decides: the diff, the patch and the changed parts read hosts only from here.
   */
  host: ((element: E) => Host) | null;
}

type StoreyKindEntry<K extends StoreyArrayKey> = KindEntry<NonNullable<Storey[K]>[number]>;
type ComponentKindEntry<K extends ComponentArrayKey> = KindEntry<NonNullable<BuildingModel["components"]>[K][number]>;

/** The storey collections, in model order, with the schema and kind each element yields. */
export const STOREY_KINDS = {
  walls: { schema: WallSchema, kind: () => "wall", host: null },
  openings: {
    schema: OpeningSchema,
    kind: (opening: Opening) => (opening.kind === "roofWindow" ? "roof window" : opening.kind),
    host: (opening: Opening): Host =>
      opening.kind === "roofWindow"
        ? { roofPlaneId: opening.roofPlaneId, part: "cut" }
        : { wallId: opening.wallId, part: "cut" },
  },
  recesses: { schema: RecessSchema, kind: () => "recess", host: (r: Recess) => ({ wallId: r.wallId, part: "body" }) },
  slabs: { schema: SlabSchema, kind: () => "slab", host: null },
  rooms: { schema: RoomSchema, kind: () => "room", host: null },
  stairs: {
    schema: StairSchema,
    kind: () => "stair",
    host: null,
    children: (stair: Stair): ElementChild[] =>
      stair.segments.map((segment) => ({
        kind:
          segment.kind === "flight" ? "stair flight" : segment.kind === "landing" ? "stair landing" : "stair winder",
        element: segment,
      })),
  },
  railings: { schema: RailingSchema, kind: () => "railing", host: null },
  beams: { schema: BeamSchema, kind: () => "beam", host: null },
  trusses: { schema: TrussSchema, kind: () => "truss", host: null },
  gutters: { schema: GutterSchema, kind: () => "gutter", host: null },
  downpipes: { schema: DownpipeSchema, kind: () => "downpipe", host: null },
  chimneys: { schema: ChimneySchema, kind: () => "chimney", host: null },
  canopies: { schema: CanopySchema, kind: () => "canopy", host: (c: Canopy) => ({ wallId: c.wallId, part: "apart" }) },
  surrounds: {
    schema: SurroundSchema,
    kind: () => "surround",
    host: (s: Surround) => ({ wallId: s.wallId, part: "apart" }),
  },
  furnishings: { schema: FurnishingSchema, kind: () => "furnishing", host: null },
  trees: { schema: TreeSchema, kind: () => "tree", host: null },
  roofs: {
    schema: RoofSchema,
    kind: () => "roof",
    host: null,
    children: (roof: Roof): ElementChild[] => roof.planes.map((plane) => ({ kind: "roof plane", element: plane })),
  },
  dormers: {
    schema: DormerSchema,
    kind: () => "dormer",
    host: (d: Dormer) => ({ roofPlaneId: d.roofPlaneId, part: "cut" }),
  },
} satisfies { [K in StoreyArrayKey]: StoreyKindEntry<K> };

/** The component collections, after the storeys. */
export const COMPONENT_KINDS = {
  doors: { schema: DoorComponentSchema, kind: () => "door component", host: null },
  windows: { schema: WindowComponentSchema, kind: () => "window component", host: null },
} satisfies { [K in ComponentArrayKey]: ComponentKindEntry<K> };

/** The storey collections, in model order. */
// `Object.keys` is typed `string[]`; the table's `satisfies` clause makes its keys exactly the storey collections.
export const STOREY_COLLECTIONS = Object.keys(STOREY_KINDS) as readonly StoreyArrayKey[];
export type StoreyCollection = StoreyArrayKey;

/** The component collections, after the storeys. */
// As above, for the component table.
export const COMPONENT_COLLECTIONS = Object.keys(COMPONENT_KINDS) as readonly ComponentArrayKey[];
export type ComponentCollection = ComponentArrayKey;

/**
 * The host of a node, from its collection's entry; null for a kind placed on its own and for a node with no
 * place of its own (a storey, a stair's segment, a roof's plane), none of which is hosted.
 */
export function hostOf(n: IdNode): Host | null {
  if (!("place" in n)) return null;
  // As in `idNodes`: indexing the table by a union of collections loses the pairing of entry and element.
  const entry = ("storey" in n.place ? STOREY_KINDS[n.place.collection] : COMPONENT_KINDS[n.place.collection]) as {
    host: ((element: { id: string }) => Host) | null;
  };
  return entry.host?.(n.element) ?? null;
}
