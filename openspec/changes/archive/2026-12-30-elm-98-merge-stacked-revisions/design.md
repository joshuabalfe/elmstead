# Design

## Context

`composeRevisions` (`src/shared/diff/patch.ts`) takes each layer's diff against the base, applies it in
order, and records an id two layers list with different values as a clash; the later layer wins the whole
element, and `owners` says which layer draws each id. `planLayers` (`src/frontend/lib/layer-plan.ts`) turns
that into which loaded IFC shows each item: the engine loads one IFC per layer and hides the items a layer
does not own. So a value that no layer holds has no geometry anywhere. Checked on the built Elmstead outputs:
`wall-garden-boundary` differs from the base in `end` (garage) and `start` (dining), `wall-garden-party-fence`
in `end` (garage) and `start` (stairwell-extension), and `gate-garden` is removed by the garage and moved by the
dining.

## Goals / Non-Goals

**Goals:** the boundary and the fence above combine; a real conflict is still reported.

**Non-Goals:** merging inside a field, merging nested revisions (they build on their parent), and changing
the Diff view.

## Decisions

- **Three-way merge by top-level field.** For each id two or more layers list, compare each field with the
  base's: a field one layer changed takes its value, two equal changes are kept, two different changes clash
  and the later layer wins that field. A field is a whole JSON value, so a point, an outline or a component
  list is never merged inside. Rejected: a deep merge, which can build a wall no one wrote (two edits to one
  outline's different points can cross).
- **Changed against removed is a clash and the removal wins.** The gate is the case: the garage deletes it,
  the dining moves it, and a half-removed door has no meaning. Reported, so the owner sees it.
- **Added by two layers** is a clash unless equal, as now: there is no base to merge against.
- **A merged element is one whose merged value, or whose openings, differ from every layer's.** Only those need new geometry;
  every other element is drawn from its owner's IFC as now, so a stack with no merges costs nothing.
- **The server composes the IFC.** `GET /composed.ifc?model=<m>&revisions=<a,b,...>` in the dev and preview
  routes loads each built JSON from `out/`, runs the same `composeRevisions`, and writes the whole composed
  model with the existing IFC writer (no IfcOpenShell check: it is a view, not a deliverable), cached on the
  inputs' mtimes. The viewer loads it as one more model that owns only the merged ids. Rejected: writing the
  IFC in the browser (the writer is a Node module with the web-ifc WASM and the model code), and building a
  merged element's mesh by hand in the viewer (a second path for every element kind).
- **Fallback.** Where the route is missing (a static host), the later layer draws the element whole, as now,
  and the status line says the merged geometry is unavailable.
- **Clash reporting** gains `fields`, so the status line reads `wall-garden-boundary.end`.

- **A host and its openings merge too.** Today a wall one layer changes and a window in it another layer
  changes count as a clash, because the layers list the wall differently (its value against its openings).
  They do not conflict, but the result needs geometry no IFC has: the wall's own change from one layer and
  the opening cut from the other. So a merged element is also a host whose layers changed different parts of
  it, not only one with two changed fields.
- **Nested revisions need nothing.** The viewer already draws only the last of a nested chain
  (`effectiveLayers`), whose diff against the base includes its parents' changes, so a parent and its nested
  revision are never composed together.

## Risks / Trade-offs

- [The writer may not run inside the Vite plugin as it does in the CLI] → the spike did it: a composed Elmstead
  stack of three revisions was written in 248 ms from a dev server route. Whether the viewer then loads it
  cleanly is checked first when the geometry is wired in.
- [A merge of independently valid edits can be invalid together (the boundary's new start and end crossing)]
  → the composed IFC is written without the model checks, as the viewer already draws stacks that fail them
  (`example-cottage`'s `rear-extension` with `furnished` puts a bed in the moved wall); gating it would hide
  merged elements for a conflict elsewhere.
- [Per-field merging hides that two revisions touched one wall] → the status line lists the merged ids
  (`merged: wall-garden-boundary, …`); the tree marks only real clashes.

## Open Questions

- Whether `moveWall`-style edits that change both `start` and `end` should merge by translation. Left out:
  they clash by field today, and the owner's two cases do not need it.
