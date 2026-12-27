# Spec Delta

## ADDED Requirements

### Requirement: Canopy helper

`canopy(id, wallId, { face, offsetAlongWall, width, bottom, projection, depth, name?, corbels? })`
SHALL make a canopy with those values on that wall. It SHALL record no derived geometry, SHALL omit
`name` when it is not given, and SHALL omit `corbels` when they are not.

#### Scenario: Canopy over a door

- **WHEN** `canopy("canopy-front", "wall-front", { face: "right", offsetAlongWall: mm(0), width: mm(1500), bottom: mm(2650), projection: mm(250), depth: mm(200) })` is called
- **THEN** it returns a canopy with those values on `wall-front`

#### Scenario: Canopy with corbels

- **WHEN** `canopy` is called with `corbels: { width: mm(120), drop: mm(450), projection: mm(200), inset: mm(40) }`
- **THEN** the returned canopy carries them, and no `corbels` field when they are left out

#### Scenario: Without a name

- **WHEN** `canopy` is called without a name
- **THEN** the returned canopy has no `name` field