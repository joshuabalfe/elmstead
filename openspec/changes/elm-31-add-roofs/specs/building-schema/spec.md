# Spec Delta

## MODIFIED Requirements

### Requirement: Fixed set of element types

The schema SHALL describe a building as one project, one site, one building, optional door and
window components, and at least one storey. Each storey SHALL hold only walls, openings (doors and
windows), slabs, rooms, optional stairs, optional railings and optional roofs. The schema SHALL
carry `schemaVersion: 1`.

#### Scenario: Model with no storeys

- **WHEN** a model has an empty `storeys` array
- **THEN** schema validation fails

#### Scenario: Unsupported element

- **WHEN** a storey contains a field such as `dormers` that the schema does not define
- **THEN** schema validation fails

#### Scenario: Storey with a stair

- **WHEN** a storey has a valid `stairs` array
- **THEN** schema validation passes

#### Scenario: Storey without stairs

- **WHEN** a storey omits `stairs`
- **THEN** schema validation passes

#### Scenario: Storey with railings

- **WHEN** a storey has a valid `railings` array
- **THEN** schema validation passes

#### Scenario: Storey without railings

- **WHEN** a storey omits `railings`
- **THEN** schema validation passes

#### Scenario: Storey with a roof

- **WHEN** a storey has a valid `roofs` array
- **THEN** schema validation passes

#### Scenario: Storey without roofs

- **WHEN** a storey omits `roofs`
- **THEN** schema validation passes

### Requirement: Element kind table

The id walk, revision validation and the diff SHALL take the storey collections and element kinds
they handle from one table beside the schema. A storey array added to the schema without a table
entry SHALL be a type error. The table SHALL yield the id walk's nodes in model order, components
last. A roof's planes SHALL be walked as its children, directly after it, as a stair's segments
are.

#### Scenario: Untabled collection

- **WHEN** a storey array is added to the schema but not to the element-kind table
- **THEN** `npm run typecheck` fails on the table's completeness constraint

#### Scenario: Every kind walked

- **WHEN** a model carries walls, openings, slabs, rooms, stairs with segments, railings, roofs with
  planes and components
- **THEN** the id walk names each element once with its kind, storey and place, in model order,
  components last

#### Scenario: Roof planes follow their roof

- **WHEN** a roof has two planes
- **THEN** the id walk yields the `roof` node and then a `roof plane` node for each plane, in order,
  each carrying the roof's storey

## ADDED Requirements

### Requirement: Roof shape

A roof SHALL have an id, an optional name, and at least one plane. A roof plane SHALL have:

- an id;
- a plan `outline`;
- an `eaves` line, given as `start` and `end` points;
- an integer-mm `eavesHeight` relative to the storey floor, which may be negative;
- a `pitch` in degrees, with 0 ≤ pitch < 90;
- a positive `thickness`.

A roof plane SHALL NOT store any other height. The exported JSON Schema SHALL carry the pitch range.

#### Scenario: Roof with no planes

- **WHEN** a roof has an empty `planes` array
- **THEN** schema validation fails

#### Scenario: Vertical plane

- **WHEN** a roof plane's `pitch` is `90`
- **THEN** schema validation fails

#### Scenario: Flat roof plane

- **WHEN** a roof plane's `pitch` is `0`
- **THEN** schema validation passes

#### Scenario: Zero thickness

- **WHEN** a roof plane's `thickness` is `0`
- **THEN** schema validation fails

#### Scenario: Stored ridge height

- **WHEN** a roof plane carries a field such as `ridgeHeight`
- **THEN** schema validation fails, because the strict object does not define it

### Requirement: Roof plane heights are derived

A roof plane's underside SHALL be at `eavesHeight` along its eaves line and SHALL rise at `pitch` to
the left of the line, looking from `start` towards `end`. At a plan point a signed perpendicular
distance `d` to the left of the line, the underside SHALL be at `eavesHeight + d × tan(pitch)` above
the storey floor. A point to the right, such as on an overhang, has a negative `d`.

#### Scenario: Height at the ridge

- **WHEN** a plane has eaves from (0, 6000) to (0, 0), `eavesHeight` 0 and a pitch of
  atan(3200 / 4512)
- **THEN** its underside is 3200 mm above the storey floor along x = 4512

#### Scenario: Overhang below the eaves

- **WHEN** a plane's outline extends 300 mm to the right of its eaves line at a 45° pitch and
  `eavesHeight` 2500
- **THEN** its underside at the outline's downhill edge is at 2200 mm

### Requirement: Roof plane thickness

A roof plane's `thickness` SHALL be measured square to the slope. Its body SHALL rise vertically from
the underside by `thickness / cos(pitch)`.

#### Scenario: Pitched plane depth

- **WHEN** a plane is 200 mm thick at a 60° pitch
- **THEN** its body rises 400 mm vertically above its underside

#### Scenario: Flat roof

- **WHEN** a plane's pitch is 0 and its `eavesHeight` is 2700
- **THEN** its underside is at 2700 mm everywhere and its body is `thickness` deep
