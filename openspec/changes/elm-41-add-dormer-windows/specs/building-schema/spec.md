# Spec Delta

## MODIFIED Requirements

### Requirement: Fixed set of element types

The schema SHALL describe a building as one project, one site, one building, optional door and
window components, and at least one storey. Each storey SHALL hold only walls, openings (doors,
windows and roof windows), slabs, rooms, optional stairs, optional railings, optional furnishings,
optional roofs and optional dormers. The schema SHALL carry `schemaVersion: 1`.

#### Scenario: Model with no storeys

- **WHEN** a model has an empty `storeys` array
- **THEN** schema validation fails

#### Scenario: Unsupported element

- **WHEN** a storey contains a field such as `chimneys` that the schema does not define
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

#### Scenario: Storey with furnishings

- **WHEN** a storey has a valid `furnishings` array
- **THEN** schema validation passes

#### Scenario: Storey without furnishings

- **WHEN** a storey omits `furnishings`
- **THEN** schema validation passes

#### Scenario: Storey with a roof

- **WHEN** a storey has a valid `roofs` array
- **THEN** schema validation passes

#### Scenario: Storey without roofs

- **WHEN** a storey omits `roofs`
- **THEN** schema validation passes

#### Scenario: Storey with dormers

- **WHEN** a storey has a valid `dormers` array
- **THEN** schema validation passes

#### Scenario: Storey without dormers

- **WHEN** a storey omits `dormers`
- **THEN** schema validation passes

### Requirement: Element kind table

The id walk, revision validation and the diff SHALL take the storey collections and element kinds
they handle from one table beside the schema. A storey array added to the schema without a table
entry SHALL be a type error. The table SHALL yield the id walk's nodes in model order, components
last. A roof's planes SHALL be walked as its children, directly after it, as a stair's segments
are. A dormer SHALL be walked as one element of kind `dormer`; its derived parts SHALL NOT be
walked.

#### Scenario: Untabled collection

- **WHEN** a storey array is added to the schema but not to the element-kind table
- **THEN** `npm run typecheck` fails on the table's completeness constraint

#### Scenario: Every kind walked

- **WHEN** a model carries walls, openings, slabs, rooms, stairs with segments, railings, roofs with
  planes, dormers and components
- **THEN** the id walk names each element once with its kind, storey and place, in model order,
  components last

#### Scenario: Roof planes follow their roof

- **WHEN** a roof has two planes
- **THEN** the id walk yields the `roof` node and then a `roof plane` node for each plane, in order,
  each carrying the roof's storey

#### Scenario: Dormers are walked once

- **WHEN** a storey has two dormers
- **THEN** the id walk yields one `dormer` node per dormer and no node for any derived part

## ADDED Requirements

### Requirement: Dormer shape

A dormer SHALL have an `id`, an optional `name`, a host plane `roofPlaneId`, non-negative
`offsetAlongEaves` and `offsetUpSlope`, and positive `width` (outside), `depth` (on the slope),
`frontHeight` (front eave above the host top at the front), `wallThickness` (horizontal) and
`roofThickness` (square to the roof). Its `roof` SHALL have `kind` `shed` or `gabled` and a
`pitch` from 0 to less than 90 degrees, and it SHALL have a `window`. It SHALL store no other
height, outline or derived part.

#### Scenario: Shed dormer

- **WHEN** a dormer has `roof: { kind: "shed", pitch: 15 }` and all its lengths positive
- **THEN** schema validation passes

#### Scenario: Gabled dormer

- **WHEN** a dormer has `roof: { kind: "gabled", pitch: 40 }`
- **THEN** schema validation passes

#### Scenario: Unknown roof kind

- **WHEN** a dormer's roof has `kind: "curved"`
- **THEN** schema validation fails

#### Scenario: Vertical dormer roof

- **WHEN** a dormer's roof has `pitch: 90`
- **THEN** schema validation fails

#### Scenario: Stored outline

- **WHEN** a dormer carries an `outline` or a `walls` field
- **THEN** schema validation fails, because the strict object does not define it

### Requirement: Dormer window

A dormer's `window` SHALL have a positive `width` and `height` and a non-negative `sillHeight`,
measured above the host plane's top surface at the front face, and MAY name a window `componentId`.
It SHALL be centred across the front wall. It SHALL NOT carry an `offsetAlongWall`, `wallId`,
`reveal` or `swing`.

#### Scenario: Component and sill

- **WHEN** a dormer window has `componentId`, `width` 900, `height` 1200 and `sillHeight` 300
- **THEN** schema validation passes

#### Scenario: Window with a wall

- **WHEN** a dormer window carries a `wallId`
- **THEN** schema validation fails, because the strict object does not define it

#### Scenario: Negative sill

- **WHEN** a dormer window has `sillHeight: -1`
- **THEN** schema validation fails

### Requirement: Dormer placement and derived parts

A dormer SHALL be placed in its host plane's frame: X along the eaves from the eaves line's
`start`, Y up the slope. Its front wall's outer face SHALL stand at (`offsetAlongEaves`,
`offsetUpSlope`) on the plane's top surface, its back wall's outer face at `offsetUpSlope + depth`.
The opening SHALL be the `width` × `depth` rectangle from `offsetUpSlope` up the slope. The front
wall, two cheeks, back wall, dormer roof and window SHALL be derived, never stored.

#### Scenario: Front wall up a 45° slope

- **WHEN** a dormer with `offsetUpSlope` 1000 and `depth` 1500 sits on a 200 mm plane with
  `eavesHeight` 2500 and a 45° pitch
- **THEN** its front wall's outer face stands 2500 + 1000 × sin 45° + 200 × cos 45° ≈ 3348 mm
  above the floor, where its eave datum is; the wall itself runs down to the floor, its back
  wall's outer face is 2500 mm up the slope, and its opening runs from 1000 to 2500 mm up the
  slope

#### Scenario: Derived part ids

- **WHEN** a dormer with id `dormer-attic` is placed
- **THEN** its front wall, start cheek, end cheek, back wall, roof and window have the derived ids
  `dormer-attic#front`, `dormer-attic#cheek-start`, `dormer-attic#cheek-end`,
  `dormer-attic#back`, `dormer-attic#roof` and `dormer-attic#window`

#### Scenario: Derived ids are not model ids

- **WHEN** the model's id walk visits a dormer
- **THEN** it yields only the dormer's own id, not its derived part ids
