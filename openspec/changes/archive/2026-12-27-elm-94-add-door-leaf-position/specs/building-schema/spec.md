## ADDED Requirements

### Requirement: Door leaf position

A door MAY set `leafAt: { face: left|right, setback? }`, with `setback` a non-negative length that
defaults to 0. It places the leaf's body against that face of its wall, `setback` back from it. A
doorway SHALL NOT set `leafAt`. A door without it SHALL keep its leaf centred in the wall.

#### Scenario: Rolling door at the inner face

- **WHEN** a door has `rolling: true` and `leafAt: { face: "left" }`
- **THEN** schema validation passes

#### Scenario: Hinged door set back

- **WHEN** a hinged door has `leafAt: { face: "right", setback: 100 }`
- **THEN** schema validation passes

#### Scenario: Doorway with a leaf position

- **WHEN** a door with `doorway: true` sets `leafAt`
- **THEN** schema validation fails with "a doorway has no leaf to place with leafAt"
