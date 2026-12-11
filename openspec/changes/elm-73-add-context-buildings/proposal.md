# Proposal

## Why

A model shows its building with nothing round it, so an end terrace such as Elmstead reads as a
detached house: its party wall faces open air. Architectural drawings show the neighbours as
context, in a lighter line and with no detail, so the reader can see what the building is attached
to, how the roof line carries on, and how far the neighbour's rear extension and dormers reach. A
model needs that context, kept apart from the building so nothing that measures or checks the
building counts it.

## What Changes

- The schema gains an optional top-level `context` array of **context buildings** beside `site`
  and `building`, outside the storeys. A context building has an id, a name, an optional `note`
  (where its shape came from) and three lists:
  - `masses`: solid blocks, each a plan `footprint` extruded from `base` to `top` on the storey
    datum, such as the neighbour's main house and its rear extension;
  - `roofs`: roofs in the existing `Roof` shape, whose planes cap the masses, with heights on the
    storey datum because a context building has no storeys;
  - `dormers`: solid dormers placed on one of its roof planes as an existing `Dormer` is, with the
    same `roof` (a flat-roofed box is a `shed` at pitch 0), and no walls, window or thicknesses.
- The model checks check a context building's outlines, its roofs' and dormers' fit as they do for
  the building, require each roof and dormer to sit on its own context building, and report a
  context mass that overlaps the building's walls.
- The IFC gains one more `IfcBuilding` per context building, aggregated under the same `IfcSite` as
  the building and named and tagged as context. Its masses, roof planes and dormers are
  `IfcBuildingElementProxy`s contained in it, with solid bodies and a grey display colour. The
  building, its storeys and everything in them are written as before.
- The viewer draws every context building as a grey, see-through solid with only its nearest
  surface showing, and adds a **Context** switch with `?context=0|1`, on by default. Context
  follows the storey section sweep but not the storey choice, takes no part in framing, the ground's
  extent or Diff, and can be hovered to show its name. With the sun on, context casts shadows and
  does not receive them.
- Each storey's plan draws the context masses its cut passes through as grey fills with a lighter
  outline, labelled with the context building's name, in a 2 m band beside the building that ends
  in a break line. The building's drawing extent and dimensions are unchanged. The viewer's plan overlay and the
  plan-versus-3D comparison leave them out.
- A model helper, `contextBuilding()`, builds one from masses, roof planes and dormers, using the
  existing `roofPlane()` and `roof()` helpers.
- Revisions inherit their base's context unchanged and cannot edit it, and the diff does not compare
  it.
- Elmstead gains its attached neighbour: the main house, a rear extension and flat-roofed box
  dormers, with a `note` that the outline is indicative, not measured.

## Capabilities

### New Capabilities

- `context-buildings`: what a context building is, how each stage treats it, and how it stays out of
  everything that measures, checks, compares or edits the building itself.

### Modified Capabilities

- `building-schema`: the model may carry a top-level `context` array; the fixed set of element types
  and the unique-id rule extend to it.
- `model-checks`: unique ids cover context elements. The checks on context itself are specified
  under `context-buildings`.
- `ifc-export`: the spatial structure gains context `IfcBuilding`s under the site.
- `ifc-verification`: the round-trip checks context bodies and their volumes.
- `ifc-viewer`: context presentation, the **Context** switch, its storey, framing, shadow and hover
  rules.
- `plan-rendering`: context masses on the storey plans.
- `model-authoring`: the `contextBuilding()` helper.
- `pipeline-coverage`: the every-kind fixture carries a context building, and every kind still
  reaches every stage.

## Impact

- `src/shared/schema/` (schema, ids, kinds), `schema/building.schema.json` (regenerated).
- `src/backend/checks/`, `src/backend/ifc/writer.ts`, the IFC verification and its expected
  volumes.
- `src/shared/geometry/`: context mass and solid dormer bodies, reusing the roof-plane and dormer
  maths.
- `src/shared/render/plan.ts`.
- `src/frontend/scene/`: a context dressing beside Diff's, the switch, the section sweep, sun
  casters.
- `src/backend/model/helpers.ts`, `src/backend/model/revise.ts` (rejects context ids).
- `models/elmstead/`: a new `context.ts`.
- Elmstead's 3D, sun and plan pictures change. Every other model's output is unchanged.
- No new dependency.
