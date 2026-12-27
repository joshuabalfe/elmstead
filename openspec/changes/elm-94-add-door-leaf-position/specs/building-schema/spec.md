## ADDED Requirements

### Requirement: Rolling door leaf position

A door MAY set `leafAt: { face: left|right, setback? }`, with `setback` a non-negative length that
defaults to 0. It places the leaf's body against that face of its wall, `setback` back from it.
Only a door with `rolling: true` SHALL set `leafAt`. A door without it SHALL keep its leaf centred
in the wall.

#### Scenario: Rolling door at the inner face

- **WHEN** a door has `rolling: true` and `leafAt: { face: "left" }`
- **THEN** schema validation passes

#### Scenario: Hinged door with a leaf position

- **WHEN** a door without `rolling` sets `leafAt`
- **THEN** schema validation fails with "only a rolling door sets leafAt"
