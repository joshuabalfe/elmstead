# Design

## Context

See `proposal.md` - Why. The relevant current state:

- The garden is not modelled yet. The obvious first pass, a `material: "ground"` slab on
  `storey-basement` with a non-zero `elevationOffset`, would be flattened onto the basement floor in
  plan style, which draws each storey's floor fills as one plane at
  `storey.elevation + FLOOR_LIFT` (`src/frontend/scene/labels.ts`).
- `checkStairs` (`src/backend/checks/model.ts`) requires a target at the next elevation above,
  allowing several storeys at that elevation (the merged ELM-60 rule). The front external basement
  stair targets the street, so a garden level at −1000 mm would make it "skip" a floor it never
  passes.
- The plan renderer already derives a stair's plan points from flight footprints and
  landing/winder outlines (`stairPoints` in `src/shared/render/plan.ts`); the check needs the same
  footprint, per segment.
- The schema already allows a storey with only slabs (the street storey has no walls or slabs, the
  rear hall has a slab and rooms); a storey with a slab and no walls is expressible without a
  schema change.

## Goals / Non-Goals

**Goals:**

- The garden is a storey at −1000 mm whose slab is its floor, so plan style, the IFC and the storey
  selector all show its true level, and the coming patio steps have a storey to target.
- The stair check rejects passing over a floor the stair could land on, and accepts passing over a
  storey whose floor is elsewhere in plan.
- One stair-footprint definition, shared by the check and the plan renderer.

**Non-Goals:**

- Modelling the patio steps, the garden incline, or the garden's eventual street-level far end.
- Splitting a stair at the garden level or otherwise changing any stair's geometry.
- Any viewer, plan or IFC code change: the existing per-storey machinery handles an outdoor storey.

## Decisions

**The garden is its own storey.** `storey-garden` at −1000 mm, with `slab-rear-garden` as its only
element (thickness 100 mm, `material: "ground"`, no `elevationOffset`). The alternative - a slab on
the basement with an offset - cannot fix plan style or give the steps a target, and the offset
flattening is a general viewer limitation that hosting on a storey avoids rather than patches. This
is also the pattern the rear hall and half-landing storeys already use: an intermediate level is a
storey.

**The level is absolute (−1000 mm), not derived from the street.** The street is provisional (four
assumed 150 mm steps below the ground floor); the garden level was given as a level, not as a
distance below the street, so it should not move when the street is measured. The comment records
that it is 1 m below the ground floor and 400 mm below the provisional street.

**The stair rule becomes spatial: no floor beneath the stair may be passed over.** For each storey
strictly between the containing storey's elevation and the target's, compute the stair's plan
footprint (each flight's rectangle or each landing/winder outline) and test it against that
storey's slab and room outlines. A shared area is an ERROR; a storey with no floor under the stair
is passed over. Alternatives considered:

- Keep "next storey up" and special-case the garden: the check would encode one building's layout.
- Skip storeys with no rooms: the garden has no rooms but does have a floor, and the street has no
  floor at all, so the heuristic is backwards for both.
- Bound riser height instead and drop the skip rule: riser height is explicitly unbounded today,
  and a bound would have to fit the existing external stair's 278.6 mm risers; it would also reject
  the current model for reasons unrelated to this change.

The spatial rule keeps the check's real intent: a stair must name every storey it could land on.

**Overlap is a general simple-polygon test.** Floor outlines may be concave (the basement slab is
L-shaped), so `convexOverlap` is not enough. The new `polygonsOverlap` returns true when an edge of
one polygon properly crosses an edge of the other, when a vertex of one lies strictly inside the
other beyond the tolerance, or when a centroid that lies inside its own polygon also lies inside the
other (which catches identical outlines and one flush with the other's edges). Polygons that merely
touch along an edge or corner do not overlap, matching `convexOverlap` and `rectsOverlap`. The stair
footprint helper moves to `src/shared/geometry/stair.ts` (`stairFootprints`) and `stairPoints` calls
it, so the check and the plan renderer cannot drift.

## Risks / Trade-offs

- **The rule gets looser**: a stair may now span more than one storey rise if it spatially bypasses
  the floors between, and nothing bounds its riser height. The old rule was a proxy for that. The
  model checks still reject a stair that passes over a floor it could reach, and the existing models
  all target an adjacent floor, so no output changes. Recorded in the requirement.
- **ELM-60's open delta changes the same requirement** (`openspec/changes/elm-60-add-closing-winders`
  is merged but not yet archived). This delta includes ELM-60's shared-elevation clause, so the
  final requirement text is correct either way; ELM-60 should be archived before this change, or its
  sync re-checked after.
- **A new storey changes lists and snapshots**: viewer storey keys, per-storey plan output and IFC
  snapshots. The street storey is the wall-less precedent; tests and generated files are updated in
  the tasks.
- **The garden storey is an outdoor level** in a list of building floors; the selector gains a
  "Rear garden" entry. That is the intended model, and the same mechanism the street level uses.

## Migration Plan

None: a model change plus a check rule, with no persisted data or API change.
