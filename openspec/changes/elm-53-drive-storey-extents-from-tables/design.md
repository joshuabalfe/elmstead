## Context

See proposal.md for why. Today, on `main`:

- `src/shared/geometry/ground.ts` has `GROUND_EXTENTS` (a `top` and an `extent` sentence per
  collection), `storeyTopMm` (a hand-written loop per collection) and `buildingPlanExtent` (a
  hand-written spread per collection).
- `src/frontend/lib/framing.ts` has `FRAMING` (an `extent` and a `height` sentence per collection),
  `shownPlanExtent` (a second hand-written spread, of the shown storeys) and `shownHeightRange`
  (tops from `storeyTopMm` plus a drawn roof's top, and a hand-written list of undersides).
- `src/frontend/lib/storeys.ts` has `ROOF_PARTS` (a sentence per collection) and `roofPartIds` (a
  hand-written list of three collections).
- `tests/framing.test.ts` pins FRAMING's `none` height rows to what `shownHeightRange` does. Nothing
  pins the other columns or the other two tables.

ELM-50 deferred one shared table because "the callers want different policies, and it risks
snapshot changes". Reading the callers, the policies that differ on purpose are three, and each is
a rule on one collection or one column, not a different measure:

1. A storey's top leaves its roofs out: they are drawn apart from their storey.
2. The camera counts a storey's roofs, in plan and in height, only while they are drawn.
3. Only the camera uses undersides; the ground has no bottom.

The rest are drift: the ground takes a beam's and a truss's end points (and a truss's apex), the
camera their footprints; the ground passes a gutter and a downpipe through `gutterSpec` and
`downpipeSpec`, the camera passes them as they are (the specs copy fields, so these agree). Every
model and revision in the repository gives the same ground extent and camera extent today, with and
without the beam and truss change, because no beam or truss reaches a bound (walls, slabs, railings,
gutters, downpipes and roof overhangs do).

## Goals / Non-Goals

**Goals:**

- One table, typed over every storey collection, whose entries are the functions that measure each
  collection: the stages iterate it, so a row and the stage cannot disagree.
- The ground and the camera measure every collection alike.
- `roofPartIds` driven by a table of functions in the same way.
- Byte-identical output: IFC and SVG snapshots, and every model's build output, unchanged.

**Non-Goals:**

- `STOREY_WRITES` (the IFC writer) and `PLAN_COLLECTIONS` (the plan). Their order is load-bearing
  and cross-kind, and the round trip's body coverage and the cross-stage test already catch a
  collection they leave out (ELM-50).
- `groundFootprint` (the hole the building makes in the ground). It is a different measure (walls,
  rooms and non-ground slabs as polygons) with one caller.
- Changing what any collection contributes, beyond the beam and truss footprints above.
- A per-kind registry in `kinds.ts` holding every stage's behaviour (ELM-50 rejected it).

## Decisions

**The table.** `src/shared/geometry/extent.ts` exports:

```ts
type None = `none: ${string}`;
interface CollectionExtent {
  /** Plan points that bound the storey's elements of this collection. */
  footprint: ((s: Storey) => Point[]) | None;
  /** The heights (mm, on the datum of storey elevation) its elements reach. */
  top: ((s: Storey, byId: ReadonlyMap<string, Storey>) => number[]) | None;
  /** The heights of its elements' undersides. */
  bottom: ((s: Storey) => number[]) | None;
}
export const STOREY_EXTENTS = { … } satisfies Record<StoreyCollection, CollectionExtent>;
```

It lives in `shared/geometry` because the ground (shared) and the camera (frontend) both read it;
the frontend may import shared, never the reverse. Heights are absolute (the storey's elevation
added), written with the same expressions `storeyTopMm` and `shownHeightRange` use today, so every
float is the same: `storey.elevation + wallHeight(w)`, `storey.elevation + beamTop(b)`, a
stair's destination storey's elevation, and so on. Each row reads its own collection with `?? []`
where the schema makes it optional.

The rows, as today: walls (end points; each wall's height), openings (no footprint, within their
walls; each wall opening's head; roof windows go with the roof), recesses (none; none), slabs
(outline; top; underside), rooms (outline; none, rooms have no height), stairs (none, within the
rooms and slabs; the storey each climbs to), railings (end points; top), beams, trusses, gutters,
downpipes (footprint; top; underside), furnishings (footprint; top; no underside: a furnishing has a
base, but the camera has never counted it), roofs (each plane's outline; none for the storey's top, drawn apart; the camera adds a
drawn roof's top itself), dormers (none, within the roof; each dormer's wall top). The `none`
undersides are those the camera does not count today, so the height range is unchanged.

**The callers.**

- `storeyTopMm(storey, byId)` is `Math.max(storey.elevation, …every row's top)`. The walls row gives
  `elevation + height` per wall, so this equals today's `elevation + max(0, …heights)` exactly.
- `buildingPlanExtent(model)` bounds every storey's points from every row's footprint, roofs
  included.
- `shownPlanExtent` does the same over the shown storeys, skipping the `roofs` row for a storey whose
  roofs are not drawn (`drawnRoofs`): the viewer's rule 2, written once, by name.
- `shownHeightRange` takes tops from `storeyTopMm` and a drawn roof's `roofTop`, as today, and
  bottoms from the storey's floor plus every row's `bottom`.

**`ROOF_PARTS`** becomes `{ … } satisfies Record<StoreyCollection, ((s: Storey) => string[]) | None>`:
openings give their roof windows' ids, roofs their planes' ids, dormers their ids, the rest `none: goes
with its storey`. `roofPartIds` collects them. It stays in `storeys.ts`: only the viewer has roof
units.

**Tests.** Table-driven over the every-kind fixture, replacing FRAMING's string test:

- For each collection, a copy of the fixture's storey holding only that collection: its ground and
  camera plan extents are the bounds of its row's footprint (null for a `none` row), and its top is
  the larger of its floor and its row's tops (its floor for a `none` row).
- The ground and the camera agree, with every storey and its roofs shown, for every model under
  `models/` and its revisions (found as `tests/models.test.ts` finds them) and for the fixture.
- A beam at a building's edge widens the ground by its footprint (the spec scenario).

The existing extent, top, height-range and roof-part tests stay as they are and must pass
unchanged, except `tests/ground-surface.test.ts`'s "counts a beam and a truss": it expects the
truss's feet and apex, and takes the footprint's values instead. Calling a row to get the expected value only proves the stage iterates the table, so two more tests
pin the rows apart from it: a hand-written list of the collections each column measures, and an
inline snapshot of every row's values on the fixture (every storey raised 1 m and its furnishings off the floor, so a dropped storey elevation or furnishing base shows). Changing a row to `none:`, or its expression, fails one of them until the list or the
snapshot is updated on purpose. A storey holding only dormers keeps its roofs, without which a dormer
finds no plane.

**Byte-identical output.** Gate: `tests/snapshot.test.ts` (IFC and SVG snapshots) passes with no
snapshot update, and every model's and revision's `npm run build` outputs (`building.json`,
`constraints.json`, `diff.json`, `.ifc`) have the same hashes as on `origin/main`, built into a
scratch `ELMSTEAD_OUT_DIR`.

**Alternatives considered.**

- Three tables of functions, one per caller: smaller per file, but it keeps two copies of the
  extent measure, which is where the drift came from.
- Keeping the beam and truss end points in the ground: it keeps the drift the shared table exists to
  remove, and the end points are the less accurate measure of where a beam is.

## Risks / Trade-offs

- [A beam or truss at a building's edge now widens the ground by half its width] → no model in the
  repository has one (the extents were compared); the spec scenario records it.
- [Float differences from re-associated sums] → rows use today's expressions, adding the elevation
  per element, and the build-output hash gate catches any difference.
- [`beamFootprint`, `beamBottom`, `trussFootprint` and `trussBottom` throw for a zero-run beam or a
  truss whose apex is not above its feet, so the ground now throws for such a model, as the camera
  already does] → both are model-check errors, and a build writes nothing when the checks fail, so
  neither the IFC writer nor the viewer ever measures such a model.
- [The viewer's roof rule is a named row skip in `shownPlanExtent`] → it is one line, beside
  `drawnRoofs`, and the table-driven test covers it with roofs drawn and hidden.
