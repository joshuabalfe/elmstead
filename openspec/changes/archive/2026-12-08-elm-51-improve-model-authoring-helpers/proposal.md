# Proposal

## Why

The authoring API leaves several common jobs to each model, and that is where local edits go wrong:

- A door's swing and a window's reveal are given as `left`/`right` of the direction the wall was
  drawn in, so the models carry about 20 comments of the form "the wall runs plan east, so `right`
  is the dining room". `recess()` already takes a compass face; `door()` and `window()` do not.
- A revision digs the current element out of its base with `find(...)!` and `as Door`, then spreads
  over it. A nested revision that rebuilds an element from the base model's modules instead of its
  parent silently undoes anything the parent changed on that element
  (`williamson-street/revisions/bathroom-into-bedroom-2/revisions/attic-stair.ts`), and `revise`
  cannot tell.
- Roof-slope maths (pitch from rise and run, plan run to slope length, rise over a run) is written
  by hand with `Math.tan`/`Math.cos`/`Math.atan` and `* Math.PI / 180` in about ten places.
- `stair()` cannot take a name and needs a whole `Storey`, so Elmstead writes four `Stair` literals
  by hand. Every storey writes its slab as a literal, with `elevationOffset: mm(0)` each time.
- Three model files import from `src/shared` directly, past the model API.

## What Changes

Authoring sugar only. The schema, and the JSON every model and revision emits, stay the same.

- Door swings and window reveals can be given in plan compass terms: a door `opensInto` a compass
  side of its wall and is hinged at a compass end of it, and a reveal splays to a compass face. The
  helper works out the schema's `hinge`/`side` (or `face`) from the wall's direction and throws for
  a diagonal wall, as `recess()` does. The relative `start`/`end` and `left`/`right` stay as an
  escape hatch, for diagonal walls. A standalone `swing(wall, …)` builds the value for a door
  written by spread.
- Revisions get typed lookups (`storeyOf`, `wallOf`, `roomOf`, `slabOf`, `doorOf`, `windowOf`,
  `openingOf`, `furnishingOf`) that throw a revision error naming the id, and an `update(id, fn)`
  edit: `fn` gets the element as it is in the model being revised (the parent, for a nested
  revision), and the result is validated as a replacement is.
- The attic-stair nested revision reads its parent, through `update`, instead of rebuilding
  elements from the base model's modules.
- Roof maths in the model API: `pitchFrom(rise, run)`, `slopeLength(planRun, pitch)`,
  `riseOver(planRun, pitch)`, `runFor(rise, pitch)`, and `undersideAt`/`topAt` of a roof plane
  floored to the mm.
- `stair(id, toStorey, segments, { name })` takes a storey or its id, and
  `slab(id, outline, { thickness, elevationOffset, name, material })` builds a slab with
  `elevationOffset` defaulting to 0.
- The model API exports `wallLength` as `Mm`. Models import only the model API (and the
  constraints API in a constraints file); a unit test fails on any other `src/` import under
  `models/`.
- The three models and their revisions move to the new helpers, with byte-identical output, and
  lose the comments that explained which way each wall runs. `docs/modelling.md` and the model
  skills teach the helpers.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `model-authoring`: compass swings and reveals; `stair` with a storey id and a name; a slab
  helper; roof slope maths; models import the authoring API only.
- `model-revisions`: typed lookups and the `update` edit, which sees the model being revised.

## Impact

- `src/backend/model/` (helpers, revise, a new roof-maths module, the index), tests for each.
- Every model and revision under `models/`; their output is unchanged.
- `docs/modelling.md` (the helpers and revisions sections) and the `edit-an-existing-building-model`,
  `start-a-new-building-model` and `propose-a-model-revision` skills.
- No schema change, so `schema/building.schema.json` is not regenerated.
