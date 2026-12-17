# Proposal

## Why

Every wall in a model is one uncoloured solid, so a building whose outside is painted, rendered or
clad (Elmstead is green) cannot say so: the IFC and every view show bare stone-coloured walls. IFC
has a proper element for a finish applied to a wall, `IfcCovering`, and the schema has no way to
ask for one. A per-wall finish is not an element type the existing ones can express: a wall has no
finish, a slab `material` is a presentation tag on a slab and not a layer on another element, and
presentation colour alone is lost when the model is read by another IFC tool.

## What Changes

- A wall gains an optional `covering`: `{ face: "left" | "right"; colour: "#rrggbb"; thickness?: mm }`.
  `face` is the outward side, looking from the wall's start towards its end, the convention doors
  and recesses already use. `thickness` defaults to 15 mm. A wall with no `covering` is unchanged.
- The IFC writer writes one `IfcCovering` (predefined type `CLADDING`) for each covered wall,
  related to the wall by `IfcRelCoversBldgElements`, lying against the named face and cut around the
  wall's openings, with an `IfcSurfaceStyle` in the given colour.
- The viewer recognises a covering by what it is, not by its colour (the colour is free), and in
  the `measured` style fills it as the wall's tint in that colour. Other styles show the IFC's own
  colour (the `ifc` style) or leave the covering alone (`plan`, `blueprint`, `sketch`).
- `rectWalls` takes an optional `covering` colour and applies it to the outer face of all four walls.
- Elmstead's street-facing and garden-facing outer walls are given its green (not the party walls
  or the garden's boundary walls). The colour is read from a photo of the house and is the owner's
  to correct.
- The `exterior=0` URL switch turns coverings off in the viewer, so the bare walls can be seen.
- The JSON Schema and docs are regenerated and updated.
- Not in this change: a second colour for trim, dormer walls, coverings on the inside face, a
  covering across more than one wall, or a layered wall (`IfcMaterialLayerSetUsage`).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `building-schema`: A wall has an optional covering.
- `ifc-export`: A covered wall has an `IfcCovering` cladding, cut around its openings.
- `ifc-viewer`: Coverings are recognised by type and shown in the measured style; a switch hides them.
- `model-authoring`: `rectWalls` can cover its outer faces.

## Impact

- `src/shared/schema/schema.ts` (the wall), `schema/building.schema.json` (generated).
- `src/backend/ifc/writer.ts`: the covering's solid, voids, style and relationship.
- `src/shared/geometry/` for the covering's outline around openings; `src/backend/model/helpers.ts` for `rectWalls`.
- `src/frontend/scene/` (recognising a covering, the measured fill, the `exterior` switch) and the
  sun, which should let a covering neither cast nor receive differently from its wall.
- `models/elmstead/`, `docs/modelling.md`, `docs/ifc.md`, `docs/ifc-coverage.md`, `docs/rendering.md`.
- The IFC of a covered model changes; models with no covering are byte-for-byte unchanged.
