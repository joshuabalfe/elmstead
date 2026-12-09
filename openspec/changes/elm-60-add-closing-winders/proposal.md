# Proposal

## Why

A winder can only open a stair: ELM-29 made it the first segment, followed by a flight, and left
a winder at the top for a later change. Elmstead's basement stair turns through winder treads at
both ends — the flight is approached and left through a fan of treads — so the model cannot be
built honestly with the types as they are. Approximating the top turn with a landing would put no
treads or risers into the IFC, the plan or the 3D view, and a pair of flights would put the wrong
number of risers and the wrong footprint into the stairwell.

## What Changes

- A winder MAY be the first segment, the last segment, or both; it MAY NOT be in the middle. A first
  winder is followed by a flight; a last winder is preceded by a flight. The shape of `StairWinder`
  is unchanged: `outline`, `pivot`, `entry`, `risers`.
- A closing winder's levels follow from the same rule as an opening one: tread k is one riser above
  the level before it. Its first tread is the level the preceding flight arrives at, its last tread
  is one riser below the upper storey, and the final riser steps onto the storey. Its `risers` stay
  the number of its treads, and a stair's total risers stay the sum of its segments' risers.
- The checks accept a winder last (and both ends), and the mirror of ELM-29's flight-after-winder
  check: the flight before a closing winder SHALL end on the winder's entry edge, fit its width and
  run into it.
- The stair check accepts any storey at the next elevation, so two storeys may share a level — the
  rear hall and the street level, say — and a stair may land on either without "skipping" the other.
- The IFC keeps a winder as an `IfcStairFlight` of type `WINDER` with one solid per tread; the
  treads of a closing winder rise from one riser below its base, so each tread's solid is its index
  in walking order × the riser height. A stair of winder, flight and winder is
  `TWO_QUARTER_WINDING_STAIR`; a single winder at either end is `QUARTER_WINDING_STAIR`.
- The round-trip's winder volume uses that same per-tread height for opening and closing winders.
- The plan draws a closing winder's arrow to its exit edge instead of to a following flight.
- Elmstead gains its rear-hall half landing at the building's ground level (−600 mm), with the
  straight hall's four steps down to it and the ten-step winder stair down to the basement
  (3 winder + 4 straight + 3 winder). The ground floor's rear-hall room, extension walls and the
  extension part of its slab move to the new storey.

No existing model changes, and a stair without a winder produces byte-identical output.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `building-schema`: a winder's allowed positions, and the tread levels of a closing winder.
- `model-checks`: a winder last or at both ends, and the flight before a closing winder meeting its
  entry edge.
- `ifc-export`: the winding stair types for one or two winders, and a closing winder's tread solids.
- `ifc-verification`: a winder's expected volume when its treads start one riser below its base.
- `plan-rendering`: a closing winder's arrow ends on its exit edge.

## Impact

- `src/shared/schema/schema.ts` (comments and the stair-shape statement; the fields do not change),
  `schema/building.schema.json` (regenerated if the schema changes).
- `src/shared/geometry/stair.ts` (a winder level says whether it opens or closes; tread heights),
  `src/backend/checks/model.ts`, `src/backend/ifc/writer.ts`, `src/backend/ifc/roundtrip.ts`,
  `src/shared/render/plan.ts`.
- `tests/`: winder levels and checks, IFC type and solids, round-trip, plan symbol; the winder
  fixture gains a closing winder and a both-ends stair.
- `models/elmstead/`: a new `storey-rear-hall` at `streetFloor.elevation`, its walls, room, slab,
  window and the 4-step stair; the 10-step winder stair on the basement storey; the ground floor's
  rear-hall room, extension walls and slab reworked.
- `docs/modelling.md`, `docs/ifc.md`, `docs/rendering.md`.
