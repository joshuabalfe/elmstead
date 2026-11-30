## MODIFIED Requirements

### Requirement: Fixed set of element types

The schema SHALL describe a building as one project, one site, one building, optional door and
window components, and at least one storey. Each storey SHALL hold only walls, openings (doors,
windows and roof windows), slabs, rooms, optional stairs, optional railings, optional furnishings
and optional roofs. The schema SHALL carry `schemaVersion: 1`.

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

### Requirement: Openings

An opening SHALL be a `door`, a `window` or a `roofWindow` (see _Roof window shape_), discriminated
by `kind`, and MAY name its design by `componentId`. A door or window SHALL name its host wall by
`wallId` and have an `offsetAlongWall`, `width`, `height` and `sillHeight`. A door MAY have a
`swing` of `{ hinge: start|end, side: left|right }`, or `doorway: true` for an opening with no leaf,
component or swing. A window MAY have a `reveal` of `{ face: left|right, angle }`.

#### Scenario: Unknown opening kind

- **WHEN** an opening has `kind: "skylight"`
- **THEN** schema validation fails

#### Scenario: Window with a reveal

- **WHEN** a window has `reveal: { face: "left", angle: 45 }`
- **THEN** schema validation passes

#### Scenario: Doorway

- **WHEN** a door has `doorway: true`
- **THEN** schema validation passes; the model checks reject a component or swing on it

#### Scenario: Door with a reveal

- **WHEN** a door has a `reveal`
- **THEN** schema validation fails, because doors do not have reveals

#### Scenario: Roof window

- **WHEN** an opening has `kind: "roofWindow"`, a `roofPlaneId`, `offsetAlongEaves` 1200,
  `offsetUpSlope` 600, `width` 780 and `height` 980
- **THEN** schema validation passes

#### Scenario: Roof window on a wall

- **WHEN** a roof window carries a `wallId` or a `sillHeight`
- **THEN** schema validation fails, because the strict object does not define them

## ADDED Requirements

### Requirement: Roof window shape

A roof window SHALL name its host roof plane by `roofPlaneId`. It SHALL have non-negative
`offsetAlongEaves` and `offsetUpSlope`, and a positive `width` and `height`. It SHALL NOT have a
`wallId`, `offsetAlongWall`, `sillHeight`, `swing` or `reveal`, and SHALL store no height or plan
position.

#### Scenario: Catalogue size

- **WHEN** a roof window is 780 wide and 980 high
- **THEN** schema validation passes, and those are its sizes on the slope

### Requirement: Roof window position

A roof window SHALL be placed in its plane's frame: X along the eaves line from `start` towards
`end`, and Y up the slope from the eaves line, measured on the slope. Its near-bottom corner SHALL
be at (`offsetAlongEaves`, `offsetUpSlope`), spanning `width` along X and `height` along Y.

#### Scenario: Window up a 45° slope

- **WHEN** a roof window with `offsetUpSlope` 1000 and `height` 1000 sits on a plane with
  `eavesHeight` 2500 and a 45° pitch
- **THEN** its bottom edge's underside is 2500 + 1000 × sin 45° ≈ 3207 mm above the floor, and its
  plan footprint is 1000 × cos 45° ≈ 707 mm deep

#### Scenario: Flat rooflight

- **WHEN** a roof window sits on a plane with pitch 0
- **THEN** its plan footprint is `width` × `height` at the plane's height
