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
- `ifc-viewer`: _Ground in the viewer_ changes. The viewer draws the ground element's hole over a
  sunken slab too, not only where the building stands.

## Impact

- `src/shared/geometry/ground.ts`: `groundFootprint` needs the building's ground level and adds a
  slab below it to the ground's hole footprint; its comments, and those on `GroundSurface.polygons`,
  change to match.
- The IFC ground element's voids and the viewer's ground mesh both follow from `groundSurface`, so
  they change together with no viewer-only code.
- `models/elmstead/basement/patio.ts`: the patio's `material` becomes `concrete`.
- Tests: `tests/ground-surface.test.ts` (a below-ground slab makes a hole; one at or above the
  ground does not), `tests/ground-ifc.test.ts` (the written `TERRAIN` profile has a void over a
  below-ground ground slab and none over an at-ground one), a viewer-ground case for the hole, and
  `tests/ifc.test.ts` (Elmstead's patio slab and its concrete material).
- Docs: `docs/ifc.md`'s ground paragraph and known-limit note (the external-stair example is already
  wrong and is corrected), `docs/modelling.md`'s external-works note, and `docs/rendering.md` with
  the Ground tooltip, all of which state the old rule.
- The patio's plan fill and eventual paving presentation are out of scope: it renders as a concrete
  slab for now.
- No dependency, schema or CLI change; no viewer-only code, because the viewer draws the IFC ground
  element.
