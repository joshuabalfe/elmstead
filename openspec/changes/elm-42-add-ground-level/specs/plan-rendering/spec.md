# Spec Delta

## ADDED Requirements

### Requirement: Ground level on the plan

Every plan's title block SHALL state the building's ground level in mm, and whether the plan's
storey is above ground, below ground or partly above ground, using the same rule as the IFC's
`AboveGround`. A model that omits `groundLevel` SHALL show 0 mm. This text SHALL NOT change the
plan geometry or the plan-versus-3D comparison.

#### Scenario: Storey below ground

- **WHEN** a plan is drawn for a storey whose `AboveGround` is `FALSE`
- **THEN** its title block states the ground level and "Below ground"

#### Scenario: Storey partly above ground

- **WHEN** a plan is drawn for a storey whose `AboveGround` is `UNKNOWN`
- **THEN** its title block states the ground level and "Partly above ground"

#### Scenario: Storey above ground

- **WHEN** a plan is drawn for a storey whose `AboveGround` is `TRUE`
- **THEN** its title block states the ground level and "Above ground"

#### Scenario: Model without a ground level

- **WHEN** a model omits `groundLevel`
- **THEN** every plan's title block states a ground level of 0 mm

#### Scenario: Geometry unchanged

- **WHEN** the title block gains the ground level
- **THEN** the plan's walls, fills and annotations are drawn exactly as before and the plan-versus-3D comparison is unchanged
