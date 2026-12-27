# Proposal

## Why

The owner wants the roller door of Elmstead's pitched-roof garage (elm-92) recessed more deeply
in its 450 mm street wall, with the shutter at the wall's inner face. That is how a roller shutter
is usually fitted: behind the opening, with the reveal showing from the street (27 Dec 2026).

The pipeline cannot say this today. Every door's leaf is written at the middle of its wall's
thickness, and a rolling door's plan curtain is drawn there too. The existing types can't help:

- A wall `recess` is a blind void with no filling, so it cannot hold the leaf.
- Splitting the wall into two skins would model two walls where there is one.

## What Changes

- A door MAY set `leafAt: { face: left|right, setback? }`. The leaf's 70 mm deep body (guides and
  head) then stands against that face of the wall, `setback` (default 0) back from it. Only a
  rolling door may set it; a refine rejects it on any other door.
- IFC: the `IfcDoor` is placed at that depth. The opening still cuts the full wall.
- Plan: the rolling door's curtain line and guide blocks are drawn at that depth, and the wall-top
  gap overlay carries them there too.
- Checks: a leaf that would stand outside its wall (`setback` + 70 mm more than the thickness) is
  an ERROR.
- A door without `leafAt` writes and draws byte-identically.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `building-schema`: a rolling door MAY set `leafAt`.
- `ifc-export`: the door's leaf is placed by `leafAt`.
- `plan-rendering`: a rolling door's curtain is drawn at its leaf's depth.
- `model-checks`: the leaf fits in its wall.

## Impact

- `src/shared/schema/schema.ts` and the regenerated `schema/building.schema.json`.
- `src/shared/geometry/door.ts`: `doorLeafAcross` and `DOOR_BODY_DEPTH`.
- `src/backend/ifc/writer.ts`, `src/shared/render/plan.ts` and `src/backend/checks/model.ts`.
- `tests/door-leaf-position.test.ts`.
- Docs: `modelling.md`, `ifc.md` and `rendering.md`.
