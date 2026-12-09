# Proposal

## Why

Elmstead's rear garden is the next piece of the model to build. The obvious first pass - a slab on
the basement storey - is wrong in two ways.

It is a level of its own: the garden surface sits 1.55 m above the basement floor, and the owner's
steps will climb to it from the patio. A stair must climb to a storey, so without a garden storey
the steps cannot be modelled as stairs at all: the only storey above the basement is the street,
1.95 m up. And the viewer's plan style draws each storey's floor at that storey's elevation, so a
slab with a non-zero offset on the basement storey is flattened onto the basement floor, making the
garden look level with the patio. Hosting the garden on its own storey fixes both: plan style and
the IFC then show the modelled level, and the coming steps get a storey to climb to.

The stair check requires each stair to name the next storey by elevation. With a garden level
between the basement and the street, the front external basement stair (basement to street, at the
front corner) would be reported as skipping the garden, even though the stair is at the front and
the garden is 12 m behind the house. The check needs the rule that matches the real constraint: a
stair may pass over a storey only when none of that storey's floor lies beneath its plan footprint.

The first-pass level is a flat plane at −1000 mm, as asked for: 1 m below the ground floor and
400 mm below the provisional street. The owner's garden actually inclines from about 600 mm below
street at the house end to street level at the far end, so this plane and the incline and steps that
replace it are provisional until the garden is surveyed.

## What Changes

- Add the rear garden as its own `storey-garden` at −1000 mm, with `slab-rear-garden` as the
  storey's floor, rather than a slab on the basement storey.
- Revise the stair check: a stair may target any storey above its own provided no storey between
  the two elevations has slab or room floor beneath the stair's plan footprint. Storeys sharing
  the containing storey's or the target's elevation stay allowed, as the merged ELM-60 rule has it.
- Add a general polygon-overlap helper and a stair-footprint helper, and use the footprint helper in
  the plan renderer's drawing extent instead of duplicating it.
- Update Elmstead's model pins and viewer storey lists, and regenerate the plan and IFC outputs.
- Out of scope: the patio-to-garden steps themselves (their run, width and position are not measured
  yet), the garden's incline, and any other use of the garden level.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `model-checks`: the "Stairs join two storeys" requirement changes from the next storey by
  elevation to the spatial rule above.

## Impact

- `models/elmstead`: a new `garden.ts` holding `storey-garden`; `index.ts` lists the storey.
- `src/backend/checks/model.ts` (the stair check), `src/shared/geometry/polygon.ts` and `stair.ts`
  (new helpers), `src/shared/render/plan.ts` (reuse the footprint helper).
- Tests: model checks for a skipped floor and for a storey passed over; Elmstead model pins; viewer
  storey lists; regenerated plan/IFC snapshots.
