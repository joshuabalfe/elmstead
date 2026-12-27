# Spec Delta

## ADDED Requirements

### Requirement: Wall material

A wall MAY have a `material` of `stone`, `brick` or `timber`. The material SHALL only select the
wall's presentation (its IFC colour, plan hatch and viewer patterns) and SHALL NOT change its
geometry. A wall without `material` SHALL be unaffected. An unknown material SHALL be rejected.

#### Scenario: Stone material accepted

- **WHEN** a wall has `material: "stone"`
- **THEN** schema validation passes

#### Scenario: Timber material accepted

- **WHEN** a wall has `material: "timber"`
- **THEN** schema validation passes

#### Scenario: Unknown material rejected

- **WHEN** a wall has `material: "concrete"`
- **THEN** schema validation fails

#### Scenario: Material omitted

- **WHEN** a wall omits `material`
- **THEN** it parses as before and its IFC output is unchanged

#### Scenario: Material and covering together

- **WHEN** a wall has both a `material` and a `covering`
- **THEN** schema validation passes: the material is the wall's substance, the covering a finish on one face
