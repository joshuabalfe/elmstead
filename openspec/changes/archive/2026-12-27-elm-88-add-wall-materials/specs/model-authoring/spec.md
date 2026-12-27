# Spec Delta

## ADDED Requirements

### Requirement: The wall helper can set a material

`wall` SHALL accept an optional `material` and set it on the wall, and without it the wall SHALL be
exactly as before.

#### Scenario: A material is passed through

- **WHEN** `wall` is given `material: "stone"`
- **THEN** the wall has that material

#### Scenario: Not given, nothing changes

- **WHEN** `wall` is called without a material
- **THEN** the wall has no `material` field
