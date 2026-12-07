# Design

## Context

See proposal.md - Why. Today ground is only a convention (`docs/modelling.md#external-works`): a
storey at a negative elevation holding a `material: "ground"` slab. The schema, checks, IFC writer,
plan renderer and viewer treat a basement like any other storey.

What the code gives us to build on:

- `BuildingModelSchema.building` is the shared `NamedSchema` (`id`, `name`), also used by `project`.
  It has no room for a property.
- `IfcBuilding` is written with its elevation arguments null (`writer.ts`), so `ElevationOfTerrain`
  is a one-argument change.
- The writer emits **no property sets** yet. `docs/ifc-coverage.md` lists `Pset_*Common` as a gap.
  This is the first one.
- The viewer already has the rule for how high a storey reaches, `storeyTop` in
  `src/frontend/lib/storeys.ts`. It is in the frontend, in scene metres.
- The viewer adds its own three.js objects beside the IFC model (the grid, `engine.ts`), and has
  per-view switches that follow one pattern: a `ViewerState` flag, a toolbar switch and a URL
  parameter (`?furnishings=0|1`, `?labels=0|1`).
- Every plan's title block already says `Elevation <n> mm · dimensions in mm · …` (`plan.ts`).
- Optional properties already default in the consumer, not the schema: a slab's `material` is
  "treated as `concrete`" when omitted.
- Output is deterministic for a given model, and GlobalIds are derived from ids.

## Goals / Non-Goals

**Goals:**

- One place in the model that says where the ground is, written to the standard IFC4 attribute,
  stated on every plan, and written to the IFC as a ground slab every IFC viewer shows.
- Each storey's above/below/partly status in the standard IFC4 property, derived, never authored.
- The same rule for the IFC and the plan, so they cannot disagree.
- Every model has a ground level without being edited.

**Non-Goals:**

- A sloping or surveyed terrain surface. The ground is flat, at one level, and says nothing about
  slope.
- Using the above-ground status in the viewer (cut-away, tinting). The status makes that possible;
  it is a follow-up.
- `IfcSlabTypeEnum.BASESLAB`, `IfcFooting`, and `IfcSite.RefElevation` (height above sea level).
- A check tying ground slabs to `groundLevel`. Terraces and sloping plots make "the ground slab's
  top equals the ground level" wrong often enough that it would only generate noise.
- Letting a revision change `groundLevel`. Revisions edit storeys (`revise.ts`); the building is
  not editable there today, and this change does not add that.
- Any other `Pset_BuildingStoreyCommon` property. Only `AboveGround`, which we can derive.

## Decisions

**1. An explicit `groundLevel` on the building, not derived from a storey.**
The alternative was to treat the lowest `material: "ground"` slab, or a storey flagged as the
street, as the ground. That needs no schema change, but it makes a model without a street storey
unable to say where ground is, and it quietly gives meaning to a presentation flag
(`material` "SHALL only select the slab's presentation colour"). An explicit number is one source
of truth, is visible in the JSON, and matches `IfcBuilding.ElevationOfTerrain`.

**2. It is optional and means 0 when omitted.**
Alternatives: make it required, or default it in the schema so the parsed JSON always carries it.
Required would force an edit to every model, and every revision, to say something that is `0` for
most of them. A zod default would change the JSON the schema produces; the repo's pattern (slab
`material`) is to leave the JSON as authored and let consumers apply the default. 0 is the
building's zero, "finished floor level relative to the building's zero" in the schema, and by
convention the ground floor. It is exactly right for models whose ground floor is the lowest
external-facing storey, as in the example cottage and williamson-street (both at 0 mm). One helper
resolves the default so no consumer hard-codes it.

**3. It lives on the building, not the site.**
IFC puts the terrain elevation on `IfcBuilding`; `IfcSite.RefElevation` is height above sea level,
a different thing. The building is also what storey elevations are measured against. So
`BuildingSchema` becomes its own schema (`NamedSchema` plus `groundLevel`) and `project` keeps
`NamedSchema`. No new element type is needed, so the "keep the schema small" rule is met.

**4. A single level, in the same datum and unit as `Storey.elevation`.**
Integer mm (`MmSchema`), may be negative. A real plot slopes; one number is an approximation
chosen by the modeller. For elmstead it is the street level, `streetFloor.elevation`, as the owner decided. This is the same
simplification IFC makes with a single `ElevationOfTerrain`.

**5. The status is derived with a three-way rule, not authored.**
For a storey with floor level `f` and highest element `t`, against ground level `g`:
`f >= g` is above ground (`TRUE`); otherwise `t <= g` is below (`FALSE`); anything else is partly
above (`UNKNOWN`). `UNKNOWN` is the standard value for "partly above ground", which is what a sunk
basement with a lightwell is. A boolean would force a wrong answer for it. Deriving the status
means it cannot drift from the elevations, which is the point of the model being the single source
of truth.

**6. "Highest element" reuses the viewer's `storeyTop` rule, and the status is computed once.**
The IFC writer, the plan and the viewer must not disagree about how high a storey reaches.
`storeyTop` already covers walls, openings, slabs, railings, furnishings and stairs (and, since ELM-41 and ELM-43, beams, trusses, gutters, downpipes and a
dormer's walls and window), and deliberately leaves out roofs. It moves to `src/shared`, returning mm (the frontend divides by
1000), and the status rule sits beside it. Both the writer and the plan call that one function.
The alternative, a copy in each, was rejected because two copies of that rule would drift.

**7. The property set is written for every storey.**
Because every building now has a ground level, there is always a value to write. A
`Pset_BuildingStoreyCommon` with only `AboveGround` is partial (the standard set has more
properties, such as `SprinklerProtected`), but a partial set is valid IFC and the other properties
stay a gap in `docs/ifc-coverage.md`. Its GlobalIds use derived keys, `<storey>#common` and
`<storey>#common-rel`, so they are deterministic.

**8. The plan states it in the title block, as text.**
A plan view has no elevation axis, so there is nothing to draw a ground line on. The title block's
subtitle already carries the storey's elevation, which is where a reader looks for levels. The text
cannot affect the geometry or the plan-versus-3D comparison. The wording is "Above ground", "Below
ground" or "Partly above ground". The line may need to wrap onto a second line, which a task
checks by eye.

**9. The IFC carries a derived ground, with a hole where the building stands; the viewer shows it.**
The writer emits one `IfcGeographicElement` `TERRAIN` in the site: a 100 mm slab whose top is at
the ground level, covering the building's plan extent plus a 5 m margin on every side, in the
`terrain` colour (its own `STYLES` entry: the viewer discards the tops of `slab` and `ground`
in plan style, and the terrain's top must stay), with a hole where the building stands (an `IfcArbitraryProfileDefWithVoids`; a
courtyard open to the sky is a separate piece, since it lies outside the building). It is derived
from the model by `groundSurface` in `src/shared/geometry/ground.ts`, never authored: it has no id
of its own, its Tag is `ground-level`, its GlobalId comes from `<building>#ground`, and it exists
only for a model with something to size it by. The footprint is the union of every storey's walls,
rooms and non-ground slabs, made with `polygon-clipping` (already used by the Diff code, now a
runtime dependency because the backend uses it too).
The hole is why this is safe: a solid slab at the ground level would run through a basement in
every IFC viewer, and the ground must not hide what lies below it. Because the ground has no
material inside the footprint, there is nothing to be see-through: the earlier viewer-only mesh,
with a faint 20% inside and a 55% outside, is gone.
Alternatives: keep a viewer-only mesh (the first version), rejected because the user wants the
ground in other IFC viewers; a hand-modelled `material: "ground"` slab per model, rejected because
it is a second source of truth that goes stale when the building changes and shrinks the framing,
though it stays available for paving; a stencil pass or a second faint layer, rejected because
the hole does the job in every viewer with no extra rendering.

**10. The ground is a real element, so it is pickable and measurable.**
It is in the fragments model like any other IFC item, so the viewer can hover and measure to it
(hovering names it "Ground"), which is useful: measuring to the ground level is a thing people
do. It belongs to no storey, so a storey choice leaves it be (`assignItems` already leaves out
items whose Tag names no model element). The storey sweep clips everything above its section
plane (renderer-global), but the plane always clears the lowest shown storey, so the ground is
only clipped if the ground level lies above that storey's top. Framing reads the model JSON, not the
fragments box, so the margin does not shrink the house in a snapshot. The level comes from the
shared resolver (decision 2), so the IFC, the viewer and the plan agree, including on the default.

**12. The viewer fades the ground's edge; the IFC does not.**
An IFC surface style has one flat transparency, so a gradient can only be a viewer effect. The
terrain's own `STYLES` entry lets the viewer recognise its material and patch it (`patchTerrain` in
`src/frontend/scene/style.ts`): alpha is 1 within 35% of the margin outside the building's plan
extent and falls to 0 at the margin's outer edge, by straight-line distance so the corners round
off. The material is transparent, which is safe because the ground is the lowest thing drawn and
the building's hole is not covered. The IFC keeps its slab, 10% transparent like the viewer's, so other viewers show a hard edge.

**11. The viewer's switch hides and shows the ground item, on by default.**
**Ground** is a `ViewerState` flag, a toolbar switch and `?ground=0|1`, as **Furniture** is. It
hides the ground's items with `setVisible`, and `storeyMotion.apply` reapplies it, so the storey
selection and the switch cannot undo each other. The default is on, in snapshots too: the point is
that the picture says where ground is. `?ground=0` gets the old picture back. It applies in plan
style too, since plan is the default style, and the tests that compare pictures take it.

## Risks / Trade-offs

- **The default can be wrong.** A model with an external street storey below 0 that omits
  `groundLevel` would be told the street is below ground and the ground floor is at ground. →
  `docs/modelling.md` says to set `groundLevel` whenever the model has external storeys, and the
  elmstead task does. No check enforces it (see Non-Goals).
- **The status depends on the chosen level.** With the ground level at elmstead's street
  (`streetFloor.elevation`), the basement may come out partly above ground, not below, because its
  walls reach above the street. That is true at the front and may not be at the rear. → The level is
  the owner's decision; report the result rather than moving the level to change it.
- **One level for a sloping plot is a simplification.** → Document it; terrain geometry is the
  proper answer and stays a follow-up.
- **`IfcLogical` support in the writer library.** `AboveGround` is `IfcLogical`, which can be
  `TRUE`, `FALSE` or `UNKNOWN`, not `IfcBoolean`. → The first task writes one by hand and runs the
  IfcOpenShell check before anything else is built on it. If the library cannot write `UNKNOWN`, we
  stop and revisit decision 5.
- **First property set in the writer.** It adds `IfcPropertySet`, `IfcPropertySingleValue` and
  `IfcRelDefinesByProperties`, and so a small, reusable helper. → Keep the helper generic enough
  for later `Pset_*Common` work, but add no other properties now.
- **Every model's output changes.** Every IFC, every plan and every 3D view differs from before. →
  No model JSON changes except elmstead's. The example cottage's SVG snapshot is updated on
  purpose, and the PR shows the title block and the 3D view, with and without `?ground=0`.
- **The IFC gains a synthetic element.** A model's IFC now holds a ground slab no one drew. → It is
  derived and deterministic, tagged `ground-level`, named Ground, and left out of a model with
  nothing to size it by; the docs say so.
- **The footprint is the whole building's, not the shown storeys'.** It does not change with the
  storey choice, so the hole is the whole building's footprint even when one small storey is
  shown. → Intended: the ground must not move or change when a storey is chosen.
- **A hole is the building's footprint, not its true ground contact.** A bay or an upper storey that
  overhangs the ground floor widens the hole, so a strip of bare hole shows under it. → Accepted: it
  errs towards showing what is there.
- **Holes in a profile are new to the writer.** `docs/ifc-coverage.md` listed holes in slabs as a
  gap. → Only this element uses them; web-ifc meshes it, IfcOpenShell validates it, and a test
  round-trips it.
- **The ground can be picked and measured to.** → Intended (decision 10): it is a real element.
- **Default-on changes every 3D snapshot.** → `?ground=0` restores the picture, and snapshot
  tests that compare pictures take it.
- **Schema change.** `building.schema.json` changes, and consumers that read it see a new optional
  field. → The field is optional, so existing JSON stays valid.

## Migration Plan

No migration of models: those that omit `groundLevel` mean 0 and keep working. IFC files and plan
drawings regenerate with new content, and the example cottage's snapshot is reviewed and updated
with `npx vitest run -u`. Rolling back means removing the field and the output.
