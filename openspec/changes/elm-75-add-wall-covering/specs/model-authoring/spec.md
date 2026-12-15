# Spec Delta

## ADDED Requirements

### Requirement: The wall helpers can set a covering

`wall` SHALL accept an optional `covering` and set it on the wall, and without it the wall SHALL be exactly as before.

#### Scenario: A covering is passed through

- **WHEN** `wall` is given a covering
- **THEN** the wall has that covering

### Requirement: rectWalls can cover its outer faces

`rectWalls` SHALL accept an optional `covering` (a colour, and optionally a thickness) and, when
given, set it on each of its four walls with `face` on the outward side. Without it the walls SHALL
be exactly as before.

#### Scenario: All four outer faces are covered

- **WHEN** `rectWalls` is called with a covering colour
- **THEN** each wall's covering face is the one whose side looks out of the rectangle

#### Scenario: Not given, nothing changes

- **WHEN** `rectWalls` is called without a covering
- **THEN** the walls have no covering
