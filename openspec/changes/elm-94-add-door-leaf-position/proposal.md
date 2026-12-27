# Proposal

## Why

The trigger: the owner wants the roller door of Elmstead's pitched-roof garage (elm-92) recessed more deeply
in its 450 mm street wall, with the shutter at the wall's inner face. That is how a roller shutter
is usually fitted: behind the opening, with the reveal showing from the street (27 Dec 2026).

The pipeline cannot say this today. Every door's leaf is written at the middle of its wall's
thickness, and a rolling door's plan curtain is drawn there too. The existing types can't help:

- A wall `recess` is a blind void with no filling, so it cannot hold the leaf.
- Splitting the wall into two skins would model two walls where there is one.

## What Changes

- A door with a leaf MAY set `leafAt: { face: left|right, setback? }`. That covers hinged, sliding
  and rolling doors; a doorway may not set it. The leaf's body (70 mm with a frame, the 50 mm leaf alone without) then
  stands against that face of the wall, `setback` (default 0) back from it.
- A model helper, `leafAt(wall, { face, setback? })`, takes the face as a compass word, as
  `swing()` and `door()` do for swings.
- IFC: the `IfcDoor` is placed at that depth. The opening still cuts the full wall.
- Plan, where the wall-top gap overlay follows each:
  - a hinged door's hinge sits on its body's face on the side it opens towards;
  - a sliding door's tracks spread across its body, where the IFC writes its leaves;
  - a rolling door's curtain is drawn at its leaf.
- Owner, 27 Dec 2026: a door without `leafAt` keeps its centred leaf. Making hinged doors default
  to the face they open towards would move every model's doors, so it is a separate decision.
- Checks: a leaf that would stand outside its wall (`setback` plus the body depth more than the thickness) is
  an ERROR.
- A door without `leafAt` writes and draws byte-identically.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `building-schema`: a door with a leaf MAY set `leafAt`.
- `ifc-export`: the door's leaf is placed by `leafAt`.
- `plan-rendering`: hinged, sliding and rolling door symbols follow `leafAt`.
- `model-checks`: the leaf fits in its wall.

## Impact

- `src/shared/schema/schema.ts` and the regenerated `schema/building.schema.json`.
- `src/shared/geometry/door.ts`: `doorLeafAcross` and `DOOR_BODY_DEPTH`.
- `src/backend/model/helpers.ts`: the `leafAt` helper.
- `src/backend/ifc/writer.ts`, `src/shared/render/plan.ts` and `src/backend/checks/model.ts`.
- `tests/door-leaf-position.test.ts`.
- Docs: `modelling.md`, `ifc.md` and `rendering.md`.
