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

#### Scenario: Model with context buildings

- **WHEN** a model has a valid top-level `context` array
- **THEN** schema validation passes

#### Scenario: Model without context buildings

- **WHEN** a model omits `context`
- **THEN** schema validation passes
