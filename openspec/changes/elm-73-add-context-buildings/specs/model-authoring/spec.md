# Spec Delta

## ADDED Requirements

### Requirement: Context helpers

The authoring API SHALL provide `contextBuilding(id, name, parts)`, `contextMass(id, footprint,
{ base, top, name? })` and `contextDormer(id, plane, placement)`, where `parts` holds the masses,
roofs (built with the existing `roofPlane()` and `roof()`), dormers and an optional `note`, and
`defineBuilding` SHALL accept a `context` array of them. A context dormer's `plane` SHALL be the
roof plane itself, from which the helper takes its `roofPlaneId`.

#### Scenario: A neighbour with a box dormer

- **WHEN** a model defines a context building with one mass, a gabled roof from `roofPlane()` and
  `roof()`, and a `contextDormer` on its rear plane with `roof: { kind: "shed", pitch: deg(0) }`
- **THEN** the model loads, its JSON has one context building with those parts, and the dormer's
  `roofPlaneId` is the rear plane's id

#### Scenario: Heights on the datum

- **WHEN** a context mass is given its `base` and `top` from the model's shared levels, such as
  `add(firstFloor.elevation, storeyHeight)`
- **THEN** its JSON `base` and `top` are those levels in mm on the storey datum
