## ADDED Requirements

### Requirement: Door leaf fits its wall

A door that sets `leafAt` SHALL be reported as an ERROR when its `setback` plus the 70 mm body depth
is more than its wall's thickness.

#### Scenario: Setback past the wall

- **WHEN** a rolling door in a 350 mm wall sets `leafAt: { face: "left", setback: 350 }`
- **THEN** `check` reports an ERROR on the door saying its leaf stands 70 mm outside the 350 mm wall
