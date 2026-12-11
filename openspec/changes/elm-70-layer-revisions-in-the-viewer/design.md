# Design

## Context

See proposal.md. Today `engine.ts` has one `currentModel`; `resident` keeps every loaded IFC of the
shown model group so a switch only swaps which one is in the scene. Diff mode already adds the
base as a second, mostly hidden model (the ghosts) and matches items to ids by IFC `Tag`. Revisions
are built as full models, and their `edits` contain functions, so only the built IFC and JSON reach
the viewer. `diffModels` already reduces a revision to id-keyed added, changed and removed lists,
against its parent for a nested revision.

## Goals / Non-Goals

**Goals:**

- Any combination of built revisions can be shown at once, and the URL reproduces it.
- Toggling a revision is instant once its IFC is loaded; no backend rebuild.
- A single checked revision looks the same as it does today.

**Non-Goals:**

- Merging geometry. When two layers change the same id, the later one is drawn whole.
- Exclusive groups or any marker in model files that says two revisions cannot combine.
- Stack support in the CLI renderer or snapshots.

## Decisions

**1. A patch is the diff, not the edit list.** Edits hold functions and cannot reach the browser.
`diffModels(parent, revision)` is already computed in the viewer, and the revision's JSON holds each
element's value. Alternative: serialise edits from `revise` (a new authoring format, and `update`
cannot be serialised).

**2. Per-id winner decides which layer draws an item.** Walk the stack in order and record, for each id,
the last layer whose patch lists it. Removed: drawn nowhere (a ghost in Diff mode, as today). Added or
changed: drawn from that layer only. Unlisted: drawn from Existing. Each layer's model shows exactly the
ids it wins and hides the rest (Fragments item visibility, matched by `Tag`). Alternative: draw every
layer whole and hide by clipping, which z-fights and double-draws.

**3. A composed JSON drives everything that is not geometry.** A pure `composeRevisions(base, layers)` in
`src/shared/diff/` applies each layer's patch to a clone of the base JSON (replace, add, remove by id,
in place within a storey). Plan overlays, labels, hover, Diff and the changes panel read it, so they
need not know about layers. Its test is the round trip in the `model-diff` spec: applying a revision's
diff to its base gives the revision.

**4. A clash is an id two layers list with different values.** Identical results are not a clash. Host
changes already reach openings in `diffModels`, so a wall changed by A and B clashes, and so do its
openings. The later layer wins whole, which can leave an earlier revision's door in a wall that no
longer has its cut-out; the clash note says so.

**5. The stack is `?revisions=` plus `?step=`.** Names are the revision part of the output name,
comma-separated, in checked order. `step` is how many are applied and is omitted when it is all of them.
Checking a revision appends it and applies it (step = length); unchecking removes it and its nested
revisions and clamps step. Legacy `?model=<model>@<revision>` is read as `?model=<model>&revisions=<chain>`,
a nested one as its parent chain, and is written back in the new form. Alternative: encode the stack in
`?model=`, which breaks the model picker's contract that `?model=` names one output.

**6. Arrows move `step`.** Right applies the next checked revision, Left lifts the last one applied.
Step 0 is Existing alone. With nothing checked the keys do nothing. The tree's depth-first stepping is
dropped; checking is how a revision is chosen.

**7. Model-level state follows the last applied layer.** The horizon field, constraint labels and
ground level come from the model of the last applied revision (or Existing at step 0), as a
single revision's do today. Alternative: compose them as well; deferred, see Open Questions.

**8. Diff colours each layer's patch.** A shown element takes the status its winning layer gives it,
and a nested revision is still compared with its parent, as now. Ghosts are the ids whose winner is a
removal, drawn from the layer below the one that removed them.

## Risks / Trade-offs

- [Several subsystems assume one `currentModel` (storey motion, sun casters, identify, measure)] →
  Keep `currentModel` as the last applied layer for those, and give the others a list of layers;
  cover each with a scenario in tasks.
- [A layered wall may not match a rebuilt composite] → The clash note, and the round-trip test on
  the JSON; geometry is the revision's own IFC, never re-derived.
- [More resident models cost memory] → Only checked revisions and Existing are added to the scene;
  the existing release-on-model-change rule stands.
- [A changed storey field (elevation) shifts a layer's storey] → Treated as a clash on the storey id
  and noted; not layered.
- [Old links and docs use `?model=a@b`] → Still read; the docs and skill are updated to the new form.

## Open Questions

- Whether constraint labels should list the constraints of every applied revision, not only the last.
