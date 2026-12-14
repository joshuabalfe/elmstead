# Spec Delta

## ADDED Requirements

### Requirement: A wall may have a covering on one face

A wall SHALL accept an optional `covering` with a `face` of `left` or `right` (looking from the
wall's start towards its end), a `colour` as a six-digit `#rrggbb` hex string, and an optional
positive `thickness` in millimetres defaulting to 15. A wall without `covering` SHALL be unaffected.
An unknown field in `covering`, a colour that is not six hex digits, or a non-positive thickness
SHALL be rejected.

#### Scenario: A covered wall is accepted

- **WHEN** a wall has `covering: { face: "right", colour: "#77815c" }`
- **THEN** the model parses, and the covering's thickness is 15 mm

#### Scenario: A bad colour is rejected

- **WHEN** a wall has `covering: { face: "left", colour: "green" }`
- **THEN** the model fails to parse, naming the covering's colour

#### Scenario: A wall with no covering is unchanged

- **WHEN** a wall has no `covering`
- **THEN** it parses as before and its IFC output is unchanged
