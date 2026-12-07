# Spec Delta

## MODIFIED Requirements

### Requirement: Fixed set of element types

The schema SHALL describe a building as one project, one site, one building, optional door and
window components, and at least one storey. Each storey SHALL hold only walls, openings (doors,
windows and roof windows), slabs, rooms, optional stairs, optional railings, optional furnishings,
optional roofs, optional dormers, optional beams, optional trusses, optional gutters, optional
downpipes and optional recesses. The schema SHALL carry `schemaVersion: 1`.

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

#### Scenario: Storey with beams

- **WHEN** a storey has a valid `beams` array
- **THEN** schema validation passes

#### Scenario: Storey without beams

- **WHEN** a storey omits `beams`
- **THEN** schema validation passes

#### Scenario: Storey with trusses

- **WHEN** a storey has a valid `trusses` array
- **THEN** schema validation passes

#### Scenario: Storey without trusses

- **WHEN** a storey omits `trusses`
- **THEN** schema validation passes

#### Scenario: Storey with gutters

- **WHEN** a storey has a valid `gutters` array
- **THEN** schema validation passes

#### Scenario: Storey without gutters

- **WHEN** a storey omits `gutters`
- **THEN** schema validation passes

#### Scenario: Storey with downpipes

- **WHEN** a storey has a valid `downpipes` array
- **THEN** schema validation passes

#### Scenario: Storey without downpipes

- **WHEN** a storey omits `downpipes`
- **THEN** schema validation passes

#### Scenario: Storey with recesses

- **WHEN** a storey has a valid `recesses` array
- **THEN** schema validation passes

#### Scenario: Storey without recesses

- **WHEN** a storey omits `recesses`
- **THEN** schema validation passes

## ADDED Requirements

### Requirement: Recesses

A recess SHALL be a blind pocket cut into one face of a wall, with no filling. It SHALL have an
`id` and an optional `name`, a `wallId` naming its host wall, a `face` of `"left"` or `"right"`
(looking from the wall's start towards its end), an `offsetAlongWall` from the wall's start, a
`width` along the wall, a `depth` into the wall from that face, a `sillHeight` above the storey
floor and a `height`. `offsetAlongWall` and `sillHeight` SHALL be non-negative, and `width`, `depth`
and `height` SHALL be positive integer millimetres.

#### Scenario: Valid recess

- **WHEN** a storey has a recess with an `id`, `wallId`, `face`, `offsetAlongWall`, `width`, `depth`, `sillHeight` and `height`
- **THEN** schema validation passes

#### Scenario: Face that is not left or right

- **WHEN** a recess has a `face` of `"north"`
- **THEN** schema validation fails on that recess

#### Scenario: Zero depth

- **WHEN** a recess has a `depth` of `0`
- **THEN** schema validation fails

#### Scenario: A recess is not a door or a window

- **WHEN** a storey lists a recess in `openings`
- **THEN** schema validation fails, because an opening is a door, a window or a roof window

#### Scenario: Exported JSON Schema

- **WHEN** the JSON Schema is regenerated
- **THEN** it describes `recesses` on a storey and the `Recess` value
