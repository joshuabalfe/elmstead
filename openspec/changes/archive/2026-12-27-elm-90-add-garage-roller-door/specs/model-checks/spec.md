## ADDED Requirements

### Requirement: Rolling doors have no glazing

A door with `rolling: true` whose design has `glazing` SHALL be an ERROR against the door: a
slatted curtain has no glass, and the glazing would be silently ignored.

#### Scenario: Rolling door with a glazed design

- **WHEN** a door has `rolling: true` and its design has `glazing`
- **THEN** an ERROR against the door says a rolling door's design has no glazing

#### Scenario: Rolling door with a plain design

- **WHEN** a door has `rolling: true` and its design has a frame and no glazing
- **THEN** no ERROR is reported
