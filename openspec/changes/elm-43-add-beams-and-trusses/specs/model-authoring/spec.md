# Spec Delta

## ADDED Requirements

### Requirement: Beam helper

`beam(id, start, end, { startTop, endTop, width, depth, name? })` SHALL make a beam with those
points and values. It SHALL record no derived geometry and SHALL omit `name` when it is not given.

#### Scenario: Level beam

- **WHEN** `beam("beam-attic", pt(0, 3000), pt(8000, 3000), { startTop: mm(2400), endTop: mm(2400), width: mm(200), depth: mm(250) })` is called
- **THEN** it returns a beam with those points, heights, width and depth

#### Scenario: Sloped beam

- **WHEN** `beam` is called with different `startTop` and `endTop`
- **THEN** the returned beam carries both heights unchanged

#### Scenario: Without a name

- **WHEN** `beam` is called with no name option
- **THEN** the returned beam has no `name` field

### Requirement: Truss helper

`truss(id, start, end, apex, { baseTop, apexTop, collarTop, width, depth, name? })` SHALL make a
truss with those points and values. It SHALL record no derived member, and SHALL omit `name` when
it is not given.

#### Scenario: Collar truss

- **WHEN** `truss("truss-attic", pt(0, 4000), pt(8000, 4000), pt(4000, 4000), { baseTop: mm(0), apexTop: mm(2500), collarTop: mm(2400), width: mm(100), depth: mm(150) })` is called
- **THEN** it returns a truss with those points, heights, width and depth

#### Scenario: Asymmetric apex

- **WHEN** `truss` is called with an apex closer to its start than its end
- **THEN** the returned truss carries that apex unchanged

#### Scenario: Without a name

- **WHEN** `truss` is called with no name option
- **THEN** the returned truss has no `name` field
