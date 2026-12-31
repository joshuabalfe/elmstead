# Proposal

## Why

Looking at a model in 2D plan or 3D gives no street context: roads are unmodelled ground and the
only place a street name exists is a context-group name used by the viewer to show and hide
neighbours. Adding each street's name onto its road would let someone orient themselves in either
view like on a site plan.

## What Changes

- **Schema:** an optional top-level `streets` array. Each street has an `id`, a `name`, a straight
  carriageway run (`from` and `to` plan points, in mm) and the carriageway `width` (mm). Streets
  are annotations, not IFC elements: they take no part in the IFC, revisions, diff, ground cuts or
  constraints.
- **Authoring:** a `street(id, name, from, to, width)` helper.
- **Checks:** street ids are unique in the model's id keyspace, and a street whose run is too
  short for its name at the label's letter height is an ERROR.
- **Plan drawings:** a plan sheet draws a street's name on its carriageway when the road comes
  within the plan's 2 m context band of the model-wide building extent, oriented along the road
  and never upside down on a north-up sheet. The label runs along the carriageway centreline. The sheet
  grows to hold the text; the street's overall dimensions and scale stay the building's. A street
  beyond the band (Culver Park, 25 m behind Elmstead's garden) is not drawn on the plans.
- **Viewer and 3D snapshots:** each street's name lies flat on the road at street level, along the
  road, turned so it reads upright from true north. The labels are on by default in every view,
  style and snapshot and are hidden by `?streets=0`; hiding context or storeys does not hide them.
  The default camera and snapshots frame the text of streets within the same 2 m band, so Picton
  Road and Trafalgar Road are in Elmstead's standard 3D snapshots; Culver Park is in the scene for
  zooming out or a camera that includes it.
- **Elmstead:** declares its three streets — Picton Road, Culver Park, Trafalgar Road — using its
  existing road and pavement measurements.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `building-schema`: the optional root `streets` array and its validation.
- `model-authoring`: the `street` helper.
- `model-checks`: street ids in the unique-id rule, and the run-fits-name check.
- `plan-rendering`: street names on the plan, their placement and the sheet growth.
- `ifc-viewer`: flat street names on the ground, their visibility switch, and framing and snapshots
  including adjacent street labels.

## Impact

- `src/shared/schema/schema.ts`, `schema/building.schema.json` (regenerated with `npm run schema`),
  `src/backend/model/helpers.ts`, `src/backend/checks/model.ts`.
- New shared placement module under `src/shared/render/`, `src/shared/render/plan.ts`,
  `src/shared/render/style.ts`.
- Viewer: new scene module for the ground text, `src/frontend/lib/framing.ts`,
  `src/frontend/scene/engine.ts`, `src/frontend/scene/lifts.ts`.
- `models/elmstead/streets.ts` (or equivalent) and `models/elmstead/index.ts`; exports from the
  context geometry modules where a constant is needed.
- Docs: `docs/modelling.md`, `docs/rendering.md`; tests for schema, checks, placement, plan,
  viewer, framing and Elmstead. No IFC output changes.
