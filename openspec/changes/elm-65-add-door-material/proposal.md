# Proposal

## Why

Every door is drawn in the same wood-brown colour (`STYLES.door`): a door's design cannot say it is
uPVC, so a PVC door and a wooden door are indistinguishable in the IFC and the 3D viewer. Elmstead's
basement front, back and patio doors are PVC, while its ground-floor front door and internal doors
are wooden, and the model should show that difference.

## What Changes

- A door component gains an optional `material` of `wood` or `pvc`, defaulting to `wood`. The
  material selects the door's presentation colour only and changes no geometry.
- `STYLES` gains `doorPvc` (an off-white for a PVC leaf's framing) and `doorPvcPanel` (a shade
  darker, for a PVC door's recessed panels), each at least 0.02 away in linear RGB from every other
  entry so the viewer's `styleOf` recognises them as themselves.
- The IFC writer draws a door leaf's framing and panels in its design's material colour: wood keeps
  the existing `door` and `doorPanel` colours byte-for-byte, PVC uses the new entries. Glazing,
  panes and the opening's frame are unchanged.
- The blue-print style gains fills for the two new entries.
- Elmstead's basement front door, glazed back door and patio door designs become `pvc`; the
  ground-floor front door and the internal doors stay wooden.
- Docs and the generated JSON Schema are updated.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `building-schema`: Door components may carry a `material` of `wood` or `pvc`, defaulting to
  `wood`; it selects presentation only.
- `ifc-export`: A door's framing and panels take its design's material colour, and the display
  colours gain `doorPvc` and `doorPvcPanel`, with the 0.02 colour-separation rule covering them.

## Impact

- Schema: `src/shared/schema/schema.ts`, `schema/building.schema.json` (generated).
- Presentation: `src/shared/ifc/styles.ts`, `src/frontend/scene/effects/blueprint-palette.ts`.
- Renderers: `src/backend/ifc/writer.ts`.
- Model: `models/elmstead/components/doors.ts`; Elmstead's IFC and 3D pictures regenerated.
- Tests: schema, door IFC piece styles, Elmstead components, and blueprint/viewer colour coverage.
- Docs: `docs/modelling.md`, `docs/ifc.md`.
- No new dependencies.
