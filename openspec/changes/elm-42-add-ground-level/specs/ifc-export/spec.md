# Spec Delta

## ADDED Requirements

### Requirement: Ground level in the IFC

The `IfcBuilding` SHALL carry the building's ground level as `ElevationOfTerrain`, in the file's
length unit. When the model omits `groundLevel`, the value SHALL be 0.

#### Scenario: Ground level written

- **WHEN** the building has `groundLevel: -450`
- **THEN** the `IfcBuilding`'s `ElevationOfTerrain` is -450 mm

#### Scenario: Default ground level

- **WHEN** the building omits `groundLevel`
- **THEN** the `IfcBuilding`'s `ElevationOfTerrain` is 0 mm

### Requirement: Storey above-ground flag

Every `IfcBuildingStorey` SHALL carry `AboveGround` in a `Pset_BuildingStoreyCommon` property set. A
storey whose floor is at or above the ground level SHALL be `TRUE`. Otherwise, a storey whose
highest element reaches no higher than the ground level SHALL be `FALSE`, and any other storey SHALL
be `UNKNOWN`, meaning partly above ground.

#### Scenario: Storey at ground level

- **WHEN** the ground level is -450 mm and a storey's floor is at -450 mm
- **THEN** its `AboveGround` is `TRUE`, however little rises above its floor

#### Scenario: Storey fully below ground

- **WHEN** the ground level is 0 mm and a storey's floor is at -2800 mm and nothing on it reaches higher than -300 mm
- **THEN** its `AboveGround` is `FALSE`

#### Scenario: Storey partly above ground

- **WHEN** the ground level is -450 mm and a storey's floor is at -2800 mm and its walls reach -200 mm
- **THEN** its `AboveGround` is `UNKNOWN`

#### Scenario: Storey above the ground floor

- **WHEN** a storey's floor is above the ground level
- **THEN** its `AboveGround` is `TRUE`

#### Scenario: Model without a ground level

- **WHEN** the model omits `groundLevel` and every storey's floor is at or above 0 mm
- **THEN** every storey's `AboveGround` is `TRUE`

### Requirement: Derived ground

The IFC SHALL contain one `IfcGeographicElement` of type `TERRAIN`, named Ground and tagged
`ground-level`, in the `IfcSite`: a slab 100 mm thick whose top is at the ground level, covering
the building's plan extent and 5 m beyond it on every side, in the `terrain` display colour, a light grey 10% transparent. It
SHALL be derived from the model, not authored, and absent for a model with nothing to size it by.

#### Scenario: Ground at the ground level

- **WHEN** the building has `groundLevel: -600`
- **THEN** the `TERRAIN` element's top face is at -600 mm and it extends 100 mm below that

#### Scenario: Deterministic

- **WHEN** the same model is built twice
- **THEN** the `TERRAIN` element is identical, with a GlobalId derived from the building's id

#### Scenario: Nothing to size it by

- **WHEN** a model has no walls, slabs, rooms, railings, beams, trusses, gutters, downpipes, furnishings or roofs
- **THEN** the IFC has no `TERRAIN` element

### Requirement: Ground has a hole for the building

The ground SHALL have a hole wherever a storey's walls, rooms or non-ground slabs stand, so it does
not cover a storey below the ground level. A courtyard open to the sky SHALL be ground, and a slab
with `material: "ground"` SHALL NOT make a hole.

#### Scenario: Hole for the building

- **WHEN** the model has a basement below the ground level
- **THEN** the `TERRAIN` element has a hole where the building stands, so it does not cover the basement

#### Scenario: Courtyard

- **WHEN** the building's footprint surrounds a courtyard open to the sky
- **THEN** the courtyard is covered by the `TERRAIN` element

#### Scenario: Ground slab left out of the footprint

- **WHEN** a storey has a slab with `material: "ground"`
- **THEN** that slab does not make a hole in the `TERRAIN` element
