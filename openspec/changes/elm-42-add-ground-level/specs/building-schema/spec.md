# Spec Delta

## ADDED Requirements

### Requirement: Ground level

The building MAY have a `groundLevel`: the level of the ground against the building, in integer
millimetres on the same datum as storey `elevation`. It MAY be negative. When omitted it SHALL mean
0, the building's zero. It SHALL be a single level for the whole building, and it SHALL NOT change
any geometry.

#### Scenario: Ground level accepted

- **WHEN** the building has `groundLevel: -450`
- **THEN** schema validation passes

#### Scenario: Ground level omitted

- **WHEN** the building omits `groundLevel`
- **THEN** schema validation passes and consumers treat the ground level as 0

#### Scenario: Fractional ground level rejected

- **WHEN** the building has `groundLevel: -450.5`
- **THEN** schema validation fails

#### Scenario: Unknown building field rejected

- **WHEN** the building has a field the schema does not define, such as `terrain`
- **THEN** schema validation fails
