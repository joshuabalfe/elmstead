# Proposal

## Why

The derived ground is a flat slab at the building's ground level, cut only where the building
stands. An area below the ground level that is not part of the building — a sunken patio, a
lightwell, a lower garden — is covered by the ground plane, so neither the viewer nor any other IFC
viewer shows it as sunken. Elmstead's rear basement patio is the first such area; more are expected.

## What Changes

- The derived ground SHALL have a hole over any slab whose top is below the ground level, whatever
  its material, so a sunken area shows through the ground in the viewer and in the IFC.
- Ground-material slabs at or above the ground level keep the existing rule: they are ground and
  make no hole.
- The rule is stated for slabs because a slab is the only element type that models a plan area below
  the ground today; future sunken areas modelled as slabs are covered without further change.
- Elmstead's rear patio changes from `material: "ground"` to `material: "concrete"` for now, as an
  interim surface. Its eventual paving-slab material is a separate, later change and is out of
  scope here.
- No schema change and no new element type.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ifc-export`: _Ground has a hole for the building_ changes. A slab whose top is below the ground
  level makes a hole whatever its material; a ground-material slab at or above the ground level
  still makes none.

## Impact

- `src/shared/geometry/ground.ts`: `groundFootprint` needs the building's ground level and adds a
  slab below it to the ground's hole footprint.
- The IFC ground element's voids and the viewer's ground mesh both follow from `groundSurface`, so
  they change together with no viewer-only code.
- `models/elmstead/basement/patio.ts`: the patio's `material` becomes `concrete`.
- Tests: `tests/ground-surface.test.ts` (a below-ground ground slab makes a hole; at or above the
  ground it does not) and `tests/ifc.test.ts` (Elmstead's ground still has one terrain style and the
  patio slab is written).
- `docs/ifc.md`: the ground's known limit changes; a sunken ground slab is no longer under the
  ground.
- No dependency, schema, CLI or viewer-only change.