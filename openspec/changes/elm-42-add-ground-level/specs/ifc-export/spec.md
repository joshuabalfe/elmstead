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
