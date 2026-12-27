## ADDED Requirements

### Requirement: Door leaf fits its wall

A door that sets `leafAt` SHALL be reported as an ERROR when its `setback` plus its body depth (70 mm with a frame, 50 mm without)
is more than its wall's thickness.

#### Scenario: Setback past the wall

- **WHEN** a rolling door with a framed design in a 350 mm wall sets `leafAt: { face: "left", setback: 350 }`
- **THEN** `check` reports an ERROR on the door saying its leaf stands 70 mm outside the 350 mm wall
