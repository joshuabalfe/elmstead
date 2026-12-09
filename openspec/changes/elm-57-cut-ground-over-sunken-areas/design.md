# Design

## Context

`groundSurface(model)` in `src/shared/geometry/ground.ts` derives the ground for both the IFC writer
and the viewer. `groundFootprint(model)` unions every storey's walls, rooms and non-ground slabs;
that footprint is subtracted from the ground's plan extent to make the hole. The result is a
`MultiPolygon`, which the IFC writer turns into an `IfcArbitraryProfileDefWithVoids` and the viewer
turns into its ground mesh, so one change serves both. A slab's top is `storey.elevation +
slab.elevationOffset`; the building's ground level is `building.groundLevel ?? 0`. Elmstead's ground
is at −600 mm and the patio slab's top is at the basement floor, −2550 mm.

## Goals / Non-Goals

**Goals:**

- A slab whose top is below the ground level makes a hole in the ground, whatever its material.
- A ground-material slab at or above the ground level still makes no hole.
- The IFC's `TERRAIN` voids and the viewer's ground mesh follow from the same derivation.

**Non-Goals:**

- Stairs, railings and other non-area elements. The front external stair already lies within the
  basement slab's outline, which is a non-ground slab and already makes the hole.
- A new `paving` material, or any schema change.
- The patio's plan fill and its paving presentation. It keeps the existing non-ground slab fill and
  renders as concrete for now; a paving material and its fill are a later change.
- Sloped ground or garden terrain, and any change to the ground's margin or thickness.

## Decisions

**1. Condition on the slab top against the ground level, not on the material.**
`groundFootprint` will include a slab when `material !== "ground"` (as now) or when its top is below
the ground level. This makes a sunken ground-material slab an excavation while leaving paving at or
above the ground as ground. An alternative was an authored flag such as `excavation: true` on the
slab; rejected because it is derivable from geometry and would grow the schema.

**2. `groundFootprint` takes the whole model.**
It needs the building's `groundLevel` as well as the storeys. `groundSurface` already has the model;
the tests pass full models. No caller needs a second derivation.

**3. The hole is the slab's exact outline.**
No extra offset or margin: the slab is the modelled sunken area, and it meets the rear wall's
outside face, so polygon-clipping merges it with the building's hole into one void. A later retaining
wall or step will define the real edge; inflating now would cut ground that is still ground.

**4. The patio's material becomes `concrete` now.**
The user wants a material change now and paving slabs eventually. `concrete` is the only non-ground
material the schema has, so it is the interim surface; a `paving` material, and its IFC surface
style and plan fill, is a later change. The ground rule does not depend on this choice: the patio
would cut the ground either way.

**5. The viewer's requirement and the docs move with the rule.**
The viewer draws the IFC ground element, so no viewer code changes; but its _Ground in the viewer_
requirement, the ground paragraphs in `docs/ifc.md` and `docs/modelling.md`, `docs/rendering.md` and
the Ground tooltip all state the old hole rule. They are updated in the same change so archiving
does not leave a stale contract.

## Risks / Trade-offs

- **A covered sunken slab cuts the ground too.** Any slab below the ground level now makes a hole,
  even if something stands over it. This matches the existing rule for non-ground slabs, and the
  model has no way to distinguish a covered excavation from an open one. If one ever appears, it
  needs a modelled distinction.
- **Elmstead's output changes visibly.** The patio's plan fill becomes the non-ground slab fill (the
  room fill) rather than the ground fill, and its IFC surface becomes concrete. The paving
  presentation and its fill are out of scope for now; inspect the plan and 3D after building.
- **Test expectations move.** Elmstead's IFC test counts one ground surface style today; that style
  disappears with the material change, and the patio slab's presence is asserted instead. The
  ground-surface tests gain the sunken/at-ground cases, and a ground-IFC case checks the written
  void.
- **The old rule is stated in more places than the obvious note.** `docs/ifc.md`'s ground paragraph
  and its external-stair example, `docs/modelling.md`, `docs/rendering.md` and the viewer requirement
  all need the qualifier; grep for the old wording before finishing.
- **No existing model has a below-ground ground slab**, so no other output changes.

## Migration Plan

None: outputs are derived and regenerate with `npm run build` / `npm run all`. No stored data or API
changes.
