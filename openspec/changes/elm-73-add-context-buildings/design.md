# Design

## Context

See proposal.md for why. The constraints that shape the approach:

- Every storey collection is listed in the element-kind table (`src/shared/schema/kinds.ts`) and in
  one compile-checked table per stage: the IFC writer's `STOREY_WRITES`, the expected volumes, the
  model checks, the plan, the ground's extent, the camera's framing and the roof ownership
  (`pipeline-coverage`). Anything put in a storey is measured, checked, compared and edited as part
  of the building.
- The viewer renders the IFC, not the JSON. The 3D snapshots are taken from the real viewer
  (`src/backend/render/snapshot3d.ts`), so whatever the viewer draws reaches the snapshots.
- The dormer geometry is pure functions of a `Dormer` and its host `RoofPlane`
  (`src/shared/geometry/dormer.ts`). The roof-plane height maths is shared in the same way
  (`src/shared/geometry/roof.ts`).
- Diff already draws see-through ghosts through Fragments' `highlight` (`src/frontend/scene/dress.ts`),
  and builds its own three.js outlines from `getItemsGeometry`. The ground already belongs to no
  storey in the viewer (`ifc-viewer`: _Ground belongs to no storey_), and in the IFC it is an
  `IfcGeographicElement` contained in the site, not in a storey (`src/backend/ifc/writer.ts`), so
  the viewer already loads an element outside every storey.
- `src/frontend/scene/context.ts` is taken: it is the viewer's shared `SceneContext`. The context
  buildings' viewer module is `src/frontend/scene/context-buildings.ts`, and the geometry module is
  `src/shared/geometry/context-building.ts`, to keep the two apart.
- Each storey's plan sheet is fitted to that storey's own drawing, with only the dimension margin
  round it (`makeView` in `src/shared/render/plan.ts`). Railings, structure and drainage already widen
  the sheet through an option the viewer's overlay leaves off.

## Goals / Non-Goals

**Goals:**

- Context is in the IFC as a correctly separate building, so another IFC tool shows it as context.
- Context is invisible to every measure of the building: extent, ground, storey tops, framing,
  checks other than its own, diff, revisions.
- Roof and dormer shapes are reused, with their maths, not re-specified.
- The ghost reads as one even tint, with no muddy overlaps.

**Non-Goals:**

- Neighbours' windows, doors, chimneys or interiors. Windows for the 45° and 25° rules are a later
  change.
- Revisions that edit context, and diffing context.
- A whole-street generator. One terrace neighbour is written by hand. A repeat helper waits until a
  model needs more than one.
- Context in the plan-versus-3D comparison.

## Decisions

### 1. A top-level `context` array, not a storey collection

A context building lives beside `site` and `building`, with its own `masses`, `roofs` and
`dormers`.

- **Why no existing type expresses it:** walls, slabs and roofs in a storey would be counted by
  every stage table above and would have to be excluded from each one by hand. Walls are also hollow,
  so a see-through ghost built from them shows every inside face. A storey also requires rooms and
  openings. A neighbour needs a solid with a roof, which no element type is.
- **Alternative: a second `building` with its own storeys.** That reuses everything, but
  `BuildingModel` holds one building throughout the pipeline: the ground, the IFC writer, the viewer's
  storey slider, and constraints. It is far larger, and it brings back the hollow-wall problem.
- **Alternative: an imported mesh.** It records no measurements and cannot be edited by a model
  author, so it was rejected.

### 2. Masses are prisms. Roofs and dormers reuse the existing shapes

A mass is `footprint` × (`base`, `top`). `roofs` are the existing `RoofSchema`, with eaves heights
on the storey datum, since a context building has no storey floor: the geometry runs with a storey
floor of 0. A context dormer is the placement and `roof` fields of `DormerSchema`, picked with
`.pick()`, so a new dormer roof kind reaches context dormers for free. A flat-roofed box is
`shed` at pitch 0, which `degFrom(0, 90)` already allows.

Bodies:

- **Mass:** an extruded footprint, built with the existing prism solid (`src/shared/geometry/prism.ts`).
- **Roof plane:** a solid from the eaves level to the plane's top surface. Where the outline overhangs
  the eaves, it is the plane's own swept slab, as for the building.
- **Dormer:** the solid that `dormerFootprintRect` and `dormerHeights` bound, from the host plane's
  top surface to the dormer roof: the front at `offsetUpSlope`, the back face at
  `offsetUpSlope + depth`, with the back heights (`hBack`, `hHostBack`) a building dormer has. A
  flat-roofed box is level at the front height, with a back face shorter by the host's rise over
  `depth`.

These are new functions in `src/shared/geometry/context-building.ts`, shared by the writer, the expected
volumes and the plan. They call the existing roof and dormer functions with a dormer whose wall and
roof thicknesses are filled with 0.

### 3. Context node kinds of their own

The id walk appends `context building`, `context mass`, `context roof`, `context roof plane` and
`context dormer` after the components, with no storey and no `IdPlace`.

- Every consumer keyed on storey kinds (the viewer's storey ownership, the diff's per-storey index,
  roof ownership) never sees them.
- With no `IdPlace`, `revise()` already rejects an edit naming one (`editable` in
  `src/backend/model/revise.ts`), with the generic "a context mass is not edited on its own". A
  case for the `context ` kinds, beside the existing one for stair parts, words it as the spec says.
  `revise()` starts from a `structuredClone` of the base, so context is carried with no change, and
  `defineBuilding` already takes every top-level model field, so it accepts `context` as it is.
- **Alternative: walk context roofs as `roof` and `roof plane`.** That would put storey-less roofs in
  front of code that assumes every roof has a storey, so it was rejected.

### 4. The IFC: same file, one more `IfcBuilding` per context building

The site aggregates the building, then each context building. Each context building is an
`IfcBuilding` with no storeys, `ObjectType` `context`, whose parts are `IfcBuildingElementProxy`s
contained directly in it. GlobalIds are derived from ids, so the building's stay the same. The writer
writes the site's `IfcRelAggregates` early, before the storeys, so the context buildings are
created after the building and that one relation is written once they exist, listing the building
and then each context building. The building's other entities keep their order; the step numbers
after the relation's old place shift, which no test or reader depends on.

- **Alternative: a separate `context.ifc` loaded alongside the main file.** This is common practice
  for keeping context out of quantities. Here the checks already scope by node kind, and one file
  keeps the viewer to one load, so it was rejected for now. It stays open if an export ever needs the
  building alone.

### 5. The viewer draws context as its own meshes, from the IFC's geometry

Fragments' `highlight` sets colour, opacity and faces, but not depth writes or draw order. So the
see-through tint would darken where parts overlap, and inside faces would show through. Instead,
`src/frontend/scene/context-buildings.ts`:

- takes the context items, found by their `Tag` against the JSON's context ids, out of the
  Fragments draw with `setVisible(false)`;
- rebuilds them from `getItemsGeometry`, as Diff's outlines are built, into one three.js group;
- draws that group in two passes: a depth-only pass, then a colour pass at `depthFunc` `LessEqual`
  with depth writes off, so only the nearest surface is tinted once;
- gives the group the section sweep's clipping planes, `castShadow` on and `receiveShadow` off, a
  `renderOrder` after the building, and the raycast that hover uses.

The **Context** switch follows the pattern of the `ground` and `furnishings` switches
(`toggleRestaged` in `engine.ts`). Each style supplies a context colour beside its other colours.
Framing and the ground's extent read the storeys only, so they exclude context without a change,
and a test proves it.

### 6. The plan draws context from the JSON, in a band beside the building

`renderPlan` draws first, under the slabs, each mass whose `base` ≤ (storey elevation +
`CUT_HEIGHT`) < `top`, in a context grey. Context sits outside the building, so nothing it is drawn
under overlaps it.

Clipping to the existing frame would show the neighbour as nothing or a sliver in the dimension
margin, because each sheet is fitted to the storey's own drawing. Instead `makeView` gains a
`context` option, as `railings` is. With it, the sheet grows by a fixed 2000 mm band on each side
where a cut mass lies beyond the drawing extent. The extent itself, and so the overall dimensions,
stay the building's. The fills are clipped to the extent plus the band with an SVG `clipPath`, and a
break line is drawn where the clip crosses a mass. One label per context building goes at the
centroid of its largest drawn part, inside the band.
`renderFloor`, `renderWallTops` and `renderPlanAnnotations` do not draw it. The plan-versus-3D test
renders its plan with context left out and its top view with `?context=0`.

### 7. Checks run the existing check functions on context, plus one new check

The outline, roof eaves, shared-edge, dormer-fit and dormer-meets-roof checks are called on the
context parts through the same functions, with the host plane looked up within the context building.
The overlap check intersects each mass footprint with each wall's segment footprint
(`wallSegmentFootprint`) using `polygon-clipping`, which is already a dependency. It reports an
intersection with area greater than 1 mm², on a storey whose height range overlaps the mass's.

## Risks / Trade-offs

- [Rebuilding context meshes from `getItemsGeometry` duplicates GPU memory for those items] → Context
  is a few hundred triangles. The Fragments copies stay hidden, and they are disposed with the model.
- [The two-pass draw interacts with the post-processing effects of the sketch and blueprint styles]
  → Task 5.1 is a spike that renders every style with context before the rest of the viewer work. If
  an effect breaks, that style falls back to a single see-through pass.
- [Context casting shadows changes Elmstead's sun pictures] → This is intended, because the neighbour
  is real. The pictures are regenerated, and the PR shows them before and after.
- [Fragments may not load geometry for proxies contained in an `IfcBuilding` with no storey] → Less
  likely, since the ground, contained in the site, already loads. It is still checked in the same
  spike. The fallback is one `IfcBuildingStorey` per context building, at its lowest `base`, named
  as context.
- [ELM-72 (trees, PR #238) modifies the same `building-schema`, `ifc-export` and `model-checks`
  requirements] → Whichever change merges second rebases its MODIFIED blocks on the specs as the
  first left them, so neither loses the other's scenarios. ELM-70 (PR #233) works in the viewer's
  revision and ghost code, next to the context module.
- [A neighbour from memory looks authoritative] → Every context building has a `note`, and Elmstead's
  says its outline is indicative and not measured. Context never carries constraints.

## Migration Plan

`context` is optional and additive, so `schemaVersion` stays 1. Existing models are unaffected, and
their output stays the same apart from Elmstead's. `schema/building.schema.json` is regenerated.
Rollback is reverting the change. No stored data depends on it.

## Open Questions

- The neighbour's dimensions: the rear extension's depth and height, the dormers' positions and
  sizes, and whether its ridge lines up with Elmstead's. Task 7.1 starts from a mirror of Elmstead's
  core and asks the owner for any of these they know. Any answer only changes Elmstead's
  `context.ts`.
