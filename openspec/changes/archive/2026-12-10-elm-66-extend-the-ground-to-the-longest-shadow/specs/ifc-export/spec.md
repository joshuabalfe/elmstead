# Spec Delta

## MODIFIED Requirements

### Requirement: Derived ground

The IFC SHALL contain one `IfcGeographicElement` of type `TERRAIN`, named Ground and tagged
`ground-level`, in the `IfcSite`: a slab 100 mm thick whose top is at the ground level, covering
the building's plan extent and a margin beyond it on every side, in the `terrain` display colour, a
light grey 10% transparent. The margin SHALL be at least 5 m, and SHALL also cover the longest
shadow the viewer can draw from the building: the tallest point above the ground level divided by
the tangent of the sun's lowest elevation (20°), plus 2 m, so a low sun's shadow falls on the
ground rather than past its edge. It SHALL be derived from the model, not authored, and absent for
a model with nothing to size it by.

#### Scenario: Ground at the ground level

- **WHEN** the building has `groundLevel: -600`
- **THEN** the `TERRAIN` element's top face is at -600 mm and it extends 100 mm below that

#### Scenario: Deterministic

- **WHEN** the same model is built twice
- **THEN** the `TERRAIN` element is identical, with a GlobalId derived from the building's id

#### Scenario: A tall building's ground

- **WHEN** the building's tallest point stands 9 m above the ground level
- **THEN** the ground extends at least 25 m beyond the building's plan extent on every side, so the
  shadow at the sun's lowest elevation lands on it

#### Scenario: Nothing to size it by

- **WHEN** a model has no walls, slabs, rooms, railings, beams, trusses, gutters, downpipes,
  furnishings or roofs
- **THEN** the IFC has no `TERRAIN` element
