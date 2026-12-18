# Proposal

## Why

An end terrace such as Elmstead is attached to a house the model does not contain, and the detail
of that house matters: its basement lightwell, with steps down and a railing, sits right against
Elmstead's front. A massing-only context (blocks, roofs and dormers) cannot say any of that without
growing a second, smaller copy of the schema. A neighbour is a building: it already has storeys,
stairs, railings, a ground and checks. The better move is to build it as a model of its own and let
Elmstead refer to it, drawn beside it as grey surrounding context.

This replaces ELM-73 (_Add context buildings_, draft PR #239), which is not merged. That change
modelled a neighbour as masses, roofs and dormers inside the model. Its viewer techniques (hover,
sweep, shadows, switch) and plan band are reused here, but its schema, IFC and geometry are not.

## What Changes

- A model may carry an optional top-level `context` array of **context models**, each a reference to
  another model by its output name, with where it stands:
  - `model`: the referenced model's name, such as `elmstead-neighbour` or `elmstead-neighbour@lightwell`;
  - `at`: where the referenced model's origin is, in this model's plan (mm);
  - `rotation`: degrees counter-clockwise, about that origin;
  - `elevation`: how far the referenced model's datum is above this model's, in mm (0 when omitted);
  - `id` and `name`, for ids and hover.
- The referenced model is a full model in `models/<name>/`, built, checked and rendered as any
  model is. Nothing in the referencing model is changed by it: the reference adds no storeys, walls
  or elements to the referencing model, its extent, its ground, its checks, its constraints, its
  diff or its revisions' edits.
- Each model builds its own IFC, and the viewer loads the referenced model's IFC beside the shown
  one, placed by the reference. The referencing model's IFC is unchanged apart from its terrain
  element, which has holes for the context models.
- `build` and `all` build each referenced model first, and say so when one cannot be found or built.
- The viewer draws each context model as pale grey, one material, opaque and lit, so a basement,
  steps and railing read as shapes without showing every wall layer. A **Context** switch and
  `?context=0|1` turn them off. Context follows the section sweep but not the storey choice, takes
  no part in framing, Diff or Transparency, casts shadows without receiving them, and is hovered
  as "<name> (context)".
- Each storey's plan draws what the cut passes through of each context model, as grey wall and
  slab footprints in a 2 m band beside the building, with a break line where the band cuts them off.
  The building's drawing extent and its overall dimensions are unchanged.
- The ground of the referencing model leaves a hole where a context model stands, including any
  sunken area of its own, and the context model's own ground is not drawn beside it.
- A model helper, `contextModel()`, builds a reference.
- A stair flight may be `solid`, filled under its treads down to its base instead of a hollow waist. Elmstead's
  and its neighbour's basement steps use it, with their top landings as blocks down to the floor, so no void
  shows under them.
- Elmstead gains `models/elmstead-neighbour/`, its attached neighbour, starting with its main
  house, rear extension and flat-roofed box dormers and then the basement lightwell with its steps
  and railing, and refers to it.

## Capabilities

### New Capabilities

- `context-models`: what a context model reference is, how it is placed, resolved and built, what it
  leaves alone in the referencing model, and what each stage draws of it.

### Modified Capabilities

- `model-authoring`: the `contextModel()` helper.
- `ifc-viewer`: loading, presenting, switching, clipping, hovering and shading context models.
- `plan-rendering`: context models on the storey plans.
- `cli`: `build` and `all` build referenced models first, and `watch` rebuilds on a change to one.
- `ifc-export`: a stair flight may be `solid`.

## Impact

- `src/shared/schema/` (the reference schema and its id kind), `schema/building.schema.json`
  (regenerated).
- `src/backend/cli/` (resolving and building referenced models), `src/backend/checks/` (missing,
  ambiguous and cyclic references, and a context model overlapping the building's walls).
- `src/shared/geometry/ground.ts` (holes for context models), `src/shared/render/plan.ts`.
- `src/frontend/scene/`: loading a second Fragments model, its placement, material and picking,
  the switch, the sun's casters.
- `src/backend/model/helpers.ts`.
- `models/elmstead-neighbour/` (new) and `models/elmstead/` (one reference).
- Elmstead's 3D, sun and plan pictures change. Every other model's output is unchanged.
- Supersedes ELM-73. Its draft PR (#239) should be closed once this is agreed, keeping its branch for
  reference.
- No new dependency.
