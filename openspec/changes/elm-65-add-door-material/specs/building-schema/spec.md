# Spec Delta

## ADDED Requirements

### Requirement: Door component material

A door component MAY have a `material` of `wood` or `pvc`, defaulting to `wood` when omitted. The
material SHALL select the door's presentation colour only and SHALL NOT change its geometry, frame,
glazing or panels.

#### Scenario: PVC material accepted

- **WHEN** a door component has `material: "pvc"`
- **THEN** schema validation passes

#### Scenario: Material omitted

- **WHEN** a door component omits `material`
- **THEN** schema validation passes and consumers treat the door as `wood`

#### Scenario: Unknown material rejected

- **WHEN** a door component has `material: "metal"`
- **THEN** schema validation fails
