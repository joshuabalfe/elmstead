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
  stated on every plan and drawn in the 3D viewer.
- Each storey's above/below/partly status in the standard IFC4 property, derived, never authored.
- The same rule for the IFC and the plan, so they cannot disagree.
- Every model has a ground level without being edited.

**Non-Goals:**

- Terrain geometry, whether a surface on `IfcSite` or an `IfcGeographicElement` `TERRAIN`. A ground
  _level_ is not a ground _surface_; the surface is a separate, larger decision.
- Using the above-ground status in the viewer (cut-away, tinting). The status makes that possible;
  it is a follow-up.
- Making the mesh terrain: it is flat, one level, and says nothing about slope.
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
`storeyTop` already covers walls, openings, slabs, railings, furnishings and stairs, and
deliberately leaves out roofs. It moves to `src/shared`, returning mm (the frontend divides by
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

**9. The viewer draws a thin mesh, fairly opaque outside the building and faint inside it, behind a switch.**
A thin slab (a few mm thick, so its edge reads in elevation views) covers the plan extent of the
building plus a 2 m margin on every side, in the ground colour from `src/shared/render/style.ts`,
depth-tested and not writing depth, so it never hides what is behind it. It is two parts that do
not overlap: outside the building's footprint it is 55% opaque, so it reads as ground; inside the
footprint it is 20% opaque, so what lies below the ground (elmstead's basement, whose walls and
rooms are under the street level) still shows through. It must not be opaque inside the building,
or a basement could not be seen. The footprint is the union of every storey's walls, rooms and
non-ground slabs, made with `polygon-clipping`, which the Diff code already uses, so there is no
new dependency; a courtyard in it is outside the building and so opaque. It sits a few mm below the
level, clear of a floor or ground slab at the same level (every default-0 model has a floor slab there,
and a model with a ground slab has its top at the level). Alternatives: one uniformly translucent
mesh (the first version), rejected because at an opacity low enough to see a basement through, the
ground outside the building barely reads; a stencil pass to cut the footprint out, rejected because
the renderer may not have a stencil buffer and the union is needed anyway; and leaving the mesh out
of plan style, rejected because plan is the viewer's default style, so the default view would never
show it. The tests that compare pictures (the plan-versus-3D comparison, snapshots) take
`?ground=0` instead.

**10. The mesh is a viewer-only object, so it is inert and sits outside the IFC.**
It is not an IFC element and not in the model's elements, so it has no id, label or constraint.
The engine adds it beside the grid and owns its disposal. It is kept out of the things that read
scene geometry. Most of that is already true by construction: picking and measuring go through
the fragments model's `raycast`, walk entry reads the model JSON, and framing reads the model's
extent. The storey sweep clips everything above its section plane (renderer-global), but the plane
always clears the lowest shown storey, so the mesh is only clipped if the ground level lies above
that storey's top. Tests pin all of this down as regressions. The level comes from the shared resolver (decision 2), so the viewer, the IFC and the plan
agree, including on the default.

**11. It follows the furniture switch's pattern, on by default.**
**Ground** is a `ViewerState` flag, a toolbar switch and `?ground=0|1`. The default is on, in
snapshots too, because a ground level that has to be asked for would go unseen: the point is that
the picture says where ground is. `?ground=0` gets the old picture back. It applies in plan style
too, since plan is the default style.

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
- **The mesh still tints a storey it passes through.** With elmstead's ground at the street, it
  cuts through the basement, so a view of the basement alone is faintly tinted inside the footprint.
  → That is what keeps the basement visible: opaque there would hide it. 20% opacity, a switch, and
  tasks that check the basement view by eye.
- **The footprint is the whole building's, not the shown storeys'.** It does not change with the
  storey choice, so a view of one small storey still has the whole building's footprint faint. →
  Intended: the mesh must not move or change when a storey is chosen.
- **Scene objects leak into code that reads the scene.** Picking, walk mode, framing and the sweep
  all look at scene geometry. → Each is covered by a test that the mesh is invisible to it
  (`specs/ifc-viewer/spec.md`, "Ground mesh is inert").
- **Default-on changes every 3D snapshot.** → `?ground=0` restores the picture, and snapshot
  tests that compare pictures take it.
- **Schema change.** `building.schema.json` changes, and consumers that read it see a new optional
  field. → The field is optional, so existing JSON stays valid.

## Migration Plan

No migration of models: those that omit `groundLevel` mean 0 and keep working. IFC files and plan
drawings regenerate with new content, and the example cottage's snapshot is reviewed and updated
with `npx vitest run -u`. Rolling back means removing the field and the output.
