# Design

## Context

See proposal.md for why. The helpers live in `src/backend/model/helpers.ts` and `revise.ts`, and
the model API is `src/backend/model/index.ts`, which re-exports the schema too. `compassSide(wall,
face)` in `src/shared/geometry/wall.ts` is the one rule for "which side of this wall is plan north",
shared by `face()`, `recess()` and the constraint resolver. The schema's `Swing` (`hinge`, `side`)
and `Reveal` (`face`) are relative to the wall's drawn direction and stay so.

Every change here must leave each model's and revision's `building.json`, `constraints.json` and
`diff.json` byte-identical. The migration is checked by building all of them on `origin/main` into
a scratch `ELMSTEAD_OUT_DIR`, then after each migration, and comparing hashes.

## Goals / Non-Goals

**Goals:** say the intent (opens into the bedroom, plan south) instead of the wall's direction;
make a nested revision unable to revert its parent by reading the base's modules; one place for
slope trigonometry; one import boundary for models.

**Non-Goals:**

- No schema change, and no change to how any element is built, checked, exported or drawn.
- No split of `helpers.ts`, no `defined()` utility (it risks key-order drift in the JSON, which
  feeds IFC GlobalIds), no `#model` subpath import, no `wallUnderRoof` profile helper, no
  constraint-file `updateConstraint`.
- Williamson Street's `groundStorey(first)` factory stays: it is not a hand-written literal.

## Decisions

### Compass swings are accepted by `door()` and built by `swing()`

`door(…, { opensInto: "south", hingeAt: "west" })` resolves through the wall `door` already has,
so the wall is not repeated. `swing(wall, { opensInto, hingeAt })` builds the same `Swing` for a
door written by spread in a revision. A value with `side` is the schema's form and is recorded as
given, so existing calls keep working.

`opensInto` is a `Compass` or `left`/`right`: `compassSide` gives the side, and `diagonal` or
`none` throw. `hingeAt` is a `Compass` or `start`/`end`: the dot product of the wall's direction
with the compass vector gives `end` when positive, `start` when negative, and throws when zero (a
direction across the wall) or for a diagonal wall. The alternative, a separate
`hinge`/`side` vocabulary in compass words, was rejected: `opensInto`/`hingeAt` reads as the intent
and cannot be mistaken for the schema's fields.

`window()`'s reveal takes `face: Compass | "left" | "right"`, resolved the same way.

### Lookups are thin and typed per kind

`storeyOf(model, id)`, and `wallOf`, `roomOf`, `slabOf`, `openingOf`, `doorOf`, `windowOf`,
`furnishingOf` over every storey of the model. Each throws `RevisionError(id, …)`. `doorOf` and
`windowOf` check `kind`, so no cast is needed. A single generic `elementOf(model, collection, id)`
was considered; named lookups read better in a model and type themselves without a type parameter.

### `update(id, fn)` is a new edit op

`{ op: "update", id, fn }`. `revise` finds the element as it is at that point in the edit list (so
earlier edits in the same revision are seen too), passes `fn` a structured clone, checks that the
result keeps the id, and validates it with the collection's schema as `replace` does, then puts it in
the same place. `fn` is typed `(current: T) => T` with `T` defaulting to the union of replaceable
elements; a model annotates the parameter (`(r: Room) => …`) to get its fields. The wrong kind is
still caught at build time by the schema check. Edits are never serialized (revise returns a
`BuildingModel`), so a function in an edit is safe.

For a nested revision the model being revised is its parent, so `update` reads the parent's
element. That is the fix for attic-stair: its bath-front return, its landing and its attic slab
become updates.

### Roof maths returns exact numbers

`pitchFrom(rise, run): Deg`, `slopeLength(planRun, pitch)`, `riseOver(planRun, pitch)` and
`runFor(rise, pitch)` return plain numbers, as derived stair dimensions do, because the models
combine several of them (an average of two slope lengths, then a half size off) before rounding
once. Rounding inside would change the output by up to 1 mm. Each is written with the same
expression as the sites it replaces (`(pitch * Math.PI) / 180`, `Math.atan(rise / run) * 180 /
Math.PI`), so the floats are identical. `undersideAt(plane, at)` and `topAt(plane, at)` wrap the
shared geometry and floor to `Mm`, for a wall that must stay under a plane. They live in a new
`src/backend/model/roof.ts`; the shared functions keep their names, so the model API's names
shadow nothing in `src/`.

### `stair` takes a `Ref`; `slab` follows the literals' key order

`stair(id, toStorey: Storey | string, segments, { name }?)` emits `id, name?, toStoreyId,
segments`, the order of the schema and of Elmstead's literals. `slab` emits `id, name?, outline,
thickness, elevationOffset, material?`, the order every slab literal uses. Key order matters: the
JSON is compared byte for byte.

### The import boundary is a unit test

`tests/model-imports.test.ts` scans every `.ts` under `models/` for `from "…"` and `import("…")`,
resolves relative specifiers, and fails on any target under `src/` other than
`src/backend/model/index.ts` and `src/backend/constraints/index.ts`. The constraints API stays a
separate entry point: its `Point` and `Face` types are the constraint schema's, which clash with the
building schema's `Point`.

`wallLength(w): Mm` is exported from the model API, rounded down to the mm, so an opening sized from
it fits the wall. Elmstead's sites either floor it already (the bay's diagonal walls) or use it on
axis-aligned walls of whole-mm length, so it does not change their output.

## Risks / Trade-offs

- [A migration rounds differently] → Each site is migrated with the same expression and the output
  hashes are compared after each commit; a site that would change keeps its old code, noted in the
  PR.
- [`update`'s `T` is not checked against the element's real kind] → The collection's schema
  rejects a value of the wrong shape, as for `replace`.
- [Compass words on a wall whose direction later flips] → `hingeAt`/`opensInto` follow the flip, but
  `offsetAlongWall` is still measured from the wall's start, so a reversed wall still moves any
  opening not placed with `centredOn`. The docs say so.

## Migration Plan

One commit per item, each building every model and revision and comparing hashes with the baseline.
No rollback beyond reverting a commit: nothing persisted changes.
