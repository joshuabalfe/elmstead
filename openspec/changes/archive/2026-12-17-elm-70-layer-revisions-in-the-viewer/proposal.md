# Proposal

## Why

The viewer shows one revision at a time, so a reviewer cannot see what two or three proposed
changes look like together. They also cannot tell which of them clash. Revisions are already
id-keyed edits on the base, and Diff mode already draws two models in one scene, so a revision can be
treated as a patch that is switched on and off.

## What Changes

- The revision tree's rows become checkboxes. The checked revisions form an ordered **stack**, in
  the order they were checked, and the viewer draws Existing with every revision in the stack
  applied as a patch.
- A revision is a patch: what `diffModels` reports against its base (its parent, for a nested
  revision). The viewer draws each element from the last applied layer that adds, changes or removes
  it, and from Existing otherwise, by matching IFC `Tag`s. No IFC is rebuilt. The patch also names the
  host of every changed opening, so a door's wall is drawn with its cut-out. A stack needs Existing
  built.
- Two revisions in the stack that both touch an id are a **clash**. The later one wins, and the tree and
  status line say which ids clash. Checking a nested revision checks its parent; unchecking a
  parent unchecks its nested revisions.
- The stack is kept in the URL: `?revisions=a,b,c`, in checked order, and `?step=<n>` for how many of
  them are applied. `?model=<model>@<revision>` still opens that one revision, so existing links
  keep working.
- Arrow Left and Right step through the stack in checked order, applying or lifting one revision at
  a time, instead of stepping through the tree.
- Plan drawing and labels follow the composed stack. Diff colours the changes of every applied revision
  (the composed stack against Existing) when revisions are stacked, and is unchanged for one revision.

Out of scope (follow-up: ELM-80): storey motion, sun casters, measure, hover and constraint labels following the last applied revision, and showing one revision whole when Existing is unbuilt. Also out of scope: building combined IFCs, 3D snapshots and plan PNGs of a stack from the CLI, a combined
Diff against Existing as a separate mode, and any change to how revisions are written.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ifc-viewer`: the revision tree becomes a stack of checked revisions, drawn as layers, kept in the URL
  and stepped by the arrow keys; Diff colours follow the stack.
- `model-diff`: a revision's diff can be applied to its base to give back the revision, and names the hosts of changed openings, so patches can be composed and drawn.

## Impact

- `src/frontend/lib/revisions.ts`, `revision-tree.ts`, `model-session.ts`, `state/store.ts`,
  `components/Toolbar.tsx`, `hooks/useViewerShortcuts.ts`, `lib/shortcuts.ts`: stack state, checkboxes, URL.
- `src/frontend/scene/engine.ts`, `diff-mode.ts`, `dress.ts`, `labels.ts`: several resident models in
  the scene at once, per-item visibility, a composed JSON for annotations.
- `src/shared/diff/`: a pure `applyDiff` / compose function shared by the viewer and its tests.
- Docs (`docs/rendering.md`, the `inspect-the-rendered-output` skill) for the new URL parameters.
- No schema, model or IFC change, so `schema/building.schema.json` and `out/` are untouched.
