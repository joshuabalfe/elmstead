# Proposal

## Why

Elmstead's gable (end) wall is modelled 250 mm thick on every storey, where the front wall is 450 mm,
because the owner's alcoves either side of the living room's chimney breast have to be somewhere:
the wall was made thin and a 350 mm breast wall stands in front of it, so the thin stretches read as
alcoves. The wall is therefore wrong in the IFC (its thickness, its volume, its type), and every
other thing built from its inner face (`endIn`) inherits the stand-in.

No existing type can say "a full-thickness wall with a pocket cut into one face":

- A `wall` is a straight prism of one thickness over its whole length. Its only cuts are openings.
- A `door` or `window` is an opening that goes through the wall and is filled by a component.
  `Opening` is a union that every consumer narrows to door or window (`isWallOpening` is "not a roof
  window"), so a third, unfilled, one-sided kind would be mistaken for a door or window in about
  seventeen places that test its `kind`.
- Splitting the wall into pieces with gaps is today's approximation, and what this change removes: it
  is several walls in IFC where the building has one, and it is the reason the wall is thin.
- A furnishing or a room outline draws the alcove but does not take material out of the wall.

## What Changes

- Add a `recesses` collection to each storey, beside `openings`, and a `Recess` value: a blind pocket
  cut into one face of a wall, with no filling.
  - `wallId`: the host wall, on the same storey.
  - `face`: `"left"` or `"right"`, looking from the wall's start towards its end (as a door's swing
    `side` is), the face the pocket is cut into.
  - `offsetAlongWall`, `width`: where it starts and how wide it is along the wall, from the wall's
    start (as an opening is).
  - `depth`: how far it goes into the wall from that face. Less than the wall's thickness.
  - `sillHeight`, `height`: from the storey floor to the pocket's base and its size up, as an
    opening's.
  - `id`, `name?`.
- Model checks:
  - `wallId` names a wall on the same storey;
  - the recess lies within the wall's length and below its top edge, as an opening does;
  - `depth` is less than the wall's thickness, so the recess never goes through (a hole through a
    wall is an opening);
  - two recesses on the same face of a wall do not overlap;
  - a recess does not overlap an opening on its wall, along the wall and in height.
- IFC export: an `IfcOpeningElement` with `PredefinedType` `RECESS`, voiding the host wall through
  `IfcRelVoidsElement`, with no `IfcRelFillsElement`. Its GlobalId comes from the recess's id, and it
  carries the id as its `Tag`, as a doorway's opening does.
- Round-trip: a wall's expected volume loses `width × depth × height` for each of its recesses.
- Plans: a recess that crosses the plan's cut height is cut out of the wall's fill, so the alcove
  shows as the wall's outline stepping back and not as a gap in the wall. One the cut plane misses
  is drawn as a dashed outline over the wall, as an uncut opening is.
- Viewer: nothing new to draw; the wall's IFC geometry already has the pocket. web-ifc builds no
  mesh for an opening element with no filling (a doorway has none today), so a recess is not
  selectable or coloured on its own: it is seen, and shown in Diff, as part of its wall.
- Diff: a recess is changed when its JSON changes or its host wall is changed, as an opening is. A
  wall is also changed when a recess on it is added, removed or changed, so the viewer's Diff, which
  can only paint meshes, shows the wall.
- Constraints: recess edges are not constraint points yet; naming a recess is an error.
- Add a `recess()` model helper that centres on a face position the way `centredOn` does for openings, and takes a compass face for an axis-aligned wall, as `face()` does.
- First use, in Elmstead (a model change, applied after the schema change): every storey's end wall
  takes the front wall's thickness, 450 mm, and the owner's two 700 mm alcoves either side of the
  living room's chimney breast, and the dining room's above it, are recesses 200 mm deep in its
  inner face. The chimney breasts and the thickened wall along the bedrooms become 150 mm walls, the
  part that projects past the new inner face, so the breasts' front faces stay 600 mm from the
  outside and every owner-measured room, constraint and floor area stays exactly where it is. Rooms
  that met a stretch of end wall with no breast and no alcove (the first-floor bedroom, the attic
  rooms) are that much smaller.
- Regenerate the schema export and update docs and tests. Models without recesses stay
  byte-identical.

Out of scope:

- recesses through a wall's thickness (an opening), curved or splayed recesses, or recesses on a
  wall's top edge or floor;
- a recess hosting a window or a door (a window set in an alcove);
- recesses anywhere but the living room and the dining room above it;
- recess edges as constraint points;
- a wall's `type` (external or internal).

## Capabilities

### New Capabilities

None: a recess is part of the existing wall, check, IFC, plan and diff behaviour.

### Modified Capabilities

- `building-schema`: a storey holds `recesses`, with the `Recess` value.
- `model-checks`: a recess's host, fit, depth and overlaps.
- `model-authoring`: the `recess()` helper.
- `ifc-export`: a recess is an `IfcOpeningElement` `RECESS` voiding its wall.
- `ifc-verification`: a wall's round-trip volume loses its recesses.
- `plan-rendering`: a recess is cut out of the wall's fill.
- `model-diff`: a recess is changed when its host wall is, and a wall when its recess is.

## Impact

- `src/shared/schema/` (`schema.ts`, `kinds.ts`, `ids.ts`) and the regenerated
  `schema/building.schema.json`.
- `src/shared/geometry/` (a recess's plan footprint and the wall's cut-through outline).
- `src/backend/checks/`, `src/backend/model/helpers.ts`, `src/backend/ifc/writer.ts` and
  `roundtrip.ts`, `src/shared/render/plan.ts`, `src/shared/diff/index.ts`.
- `models/elmstead/` (`shared.ts`, and each storey's `walls.ts`; new `ground/recesses.ts` and `first/recesses.ts`).
- `docs/modelling.md`, `docs/ifc.md`, `docs/rendering.md`.
- Tests: new recess tests, and Elmstead's pinned snapshot and wall-thickness expectations.
