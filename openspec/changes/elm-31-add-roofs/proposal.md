# Proposal

## Why

No model can have a roof. Elmstead's attic has its gable ends (ELM-11) but nothing over them, and
Williamson Street leaves its roof, and the bathroom skylight in it, out of scope. Roof windows (the
next change) need a sloping surface to sit in, so the roof has to come first.

No existing element type can express a roof plane:

- A `Slab` is flat by definition. Every slab consumer treats it as a floor: the IFC writes it as
  `IfcSlab` `FLOOR`, the plan draws its outline, the viewer hides a slab's top and uses its
  underside as the ceiling below, and the plan-versus-3D comparison reads it as floor fill. Adding
  a slope to `Slab` would make every one of those branch on it, and would still write the wrong
  IFC entity.
- A pitched `Wall` (ELM-11) can slope only its top edge. It stands vertically and cannot lie on a
  slope.

## What Changes

- Add an optional `roofs` array to each storey, holding a new `Roof` element: an id, an optional
  name, and one or more planes.
- A `RoofPlane` is one flat, sloping surface:
  - `outline`: its plan outline;
  - `eaves`: a level line on its underside, with `eavesHeight` above the storey floor;
  - `pitch`: from 0° up to (but not including) 90°, with the underside rising to the left of the
    eaves line;
  - `thickness`: measured square to the slope.

  Heights everywhere else on the plane are derived, never stored. Ridges and hips come from
  neighbouring planes meeting along a shared outline edge.

- Model checks:
  - roof and plane ids join the unique-id walk;
  - plane outlines must be simple polygons;
  - a zero-length eaves line is an ERROR;
  - two planes of one roof that share an outline edge must meet at the same underside height along
    it, otherwise ERROR.
- IFC export:
  - each roof is an `IfcRoof` contained in its storey, with no body of its own;
  - each plane is an `IfcSlab` `ROOF`, aggregated under the roof;
  - a plane's body is its underside swept vertically upwards, so its edges are plumb and planes
    meet cleanly at a ridge;
  - roofs carry a new `roof` display colour.
- Round-trip: a plane's expected volume is its plan area × thickness / cos(pitch).
- Plans: roofs are above the cut, so they are not drawn on storey plans. Storey plans stay
  byte-identical.
- Viewer:
  - roof planes are recognised by their colour and mapped to their storey;
  - their points are included in the shown bounds;
  - a **Roof** notch above the topmost storey in the storey slider (`?roof=1`) shows every storey
    with its roof. A roof over a lower storey, such as an outrigger's, appears once the slider
    reaches the storey above it. The viewer opens on the topmost storey interactively, so the top
    view still reads as that storey's plan, and on the Roof notch in snapshots, so the corner and
    top snapshots show the building's roof;
  - a changed, added or removed roof is coloured in Diff mode through its planes, because the
    `IfcRoof` that carries its id has no geometry.
- Add `roof()` and `roofPlane()` model helpers.
- First use: Elmstead's attic gets its dual-pitch roof, front and rear planes rising from the floor
  to the ridge. The pitch is derived from the ridge constants, so the roof's underside sits on the
  gable tops. The roof thickness is provisional.
- Regenerate the schema export and update the docs and tests. Models without roofs stay
  byte-identical.

Out of scope:

- roof windows (the next change, ELM-32);
- curved roofs, dormers and openings in roofs;
- eaves, fascia, gutter and tile detail;
- a roof plan drawing;
- deriving a pitched wall's profile from a roof;
- Williamson Street's roof, which lives on a branch not yet on `main`.

## Capabilities

### New Capabilities

None. Roofs extend the existing schema, check, IFC, plan and viewer capabilities, as railings did.

### Modified Capabilities

- `building-schema`: a storey MAY hold roofs. Adds the `Roof` and `RoofPlane` shape and its
  derived heights. The element kind table now includes roofs.
- `model-authoring`: `roof` and `roofPlane` helpers.
- `model-checks`: roof and plane ids join the unique-id space, plane outlines must be simple
  polygons, and adds the eaves-length and shared-edge rules.
- `ifc-export`: `IfcRoof` aggregating `IfcSlab` `ROOF` planes, the plumb-edged body, and the roof
  display colour.
- `ifc-verification`: the round-trip expects each roof plane's volume.
- `plan-rendering`: roofs stay off storey plans.
- `ifc-viewer`: roof recognition and shown bounds, the Roof notch in the storey selector and its
  arrow keys, which roofs are drawn, the default selection, and Diff colouring that reaches a
  roof's planes.

## Impact

- Schema:
  - `src/shared/schema/schema.ts`, `kinds.ts` and `ids.ts` (new `roof` and `roof plane` node
    kinds);
  - the regenerated `schema/building.schema.json`.
- New geometry: `src/shared/geometry/roof.ts`, for the underside height at a plan point, a plane's
  local frame, shared edges and volume.
- Pipeline:
  - `src/backend/checks/model.ts`;
  - `src/backend/ifc/writer.ts` and `roundtrip.ts`;
  - `src/shared/ifc/styles.ts`;
  - `src/backend/model/helpers.ts` and `index.ts`;
  - the viewer:
    - `src/frontend/scene/style.ts` (the plan-style patch) and `engine.ts` (`shownBox`, and the
      Roof notch);
    - `src/frontend/lib/storeys.ts` (`storeyTop`);
    - `src/frontend/lib/diff.ts` (roof status reaching the planes);
    - `src/frontend/scene/storey-motion.ts`, which shows and sweeps the roofs with the storeys.
- Model: `models/elmstead/attic/` gains a roof, and `models/elmstead/shared.ts` records the derived
  pitch and the provisional thickness.
- Tests: schema, checks, geometry, IFC, round-trip, plan (unchanged output), viewer browser tests,
  and elmstead integration. Regenerate Elmstead's snapshots, which now show the roof.
- Docs: `docs/modelling.md` (element table, a roofs section, the not-modelled list) and `docs/ifc.md`.
- Conflicts: PR #84 (ELM-30, furniture) also adds a storey collection, kind-table entries and a
  viewer switch. Whichever change merges second rebases onto the other.
- No new dependencies.
