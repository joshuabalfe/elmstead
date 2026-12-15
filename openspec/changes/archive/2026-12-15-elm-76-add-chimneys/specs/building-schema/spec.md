# Spec Delta

## MODIFIED Requirements

### Requirement: Fixed set of element types

The schema SHALL describe a building as one project, one site, one building, optional door and
window components, and at least one storey. Each storey SHALL hold only walls, openings (doors,
windows and roof windows), slabs, rooms, optional stairs, optional railings, optional furnishings,
optional roofs, optional dormers, optional beams, optional trusses, optional gutters, optional
downpipes, optional chimneys and optional recesses. The schema SHALL carry `schemaVersion: 1`.

#### Scenario: Model with no storeys

- **WHEN** a model has an empty `storeys` array
- **THEN** schema validation fails

#### Scenario: Unsupported element

- **WHEN** a storey contains a field such as `balconies` that the schema does not define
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

#### Scenario: Storey with chimneys

- **WHEN** a storey has a valid `chimneys` array
- **THEN** schema validation passes

#### Scenario: Storey without chimneys

- **WHEN** a storey omits `chimneys`
- **THEN** schema validation passes

#### Scenario: Storey with recesses

- **WHEN** a storey has a valid `recesses` array
- **THEN** schema validation passes

#### Scenario: Storey without recesses

- **WHEN** a storey omits `recesses`
- **THEN** schema validation passes

### Requirement: Element kind table

The id walk, revision validation and the diff SHALL take the storey collections and element kinds
they handle from one table beside the schema. A storey array added to the schema without a table
entry SHALL be a type error. The table SHALL yield the id walk's nodes in model order, components
last. A roof's planes SHALL be walked as its children, directly after it, as a stair's segments
are. A dormer SHALL be walked as one element of kind `dormer`; its derived parts SHALL NOT be
walked. A beam and a truss SHALL each be walked as one element, of kind `beam` and `truss`
respectively; a truss's derived chords and collar SHALL NOT be walked. A gutter and a downpipe
SHALL each be walked as one element, of kind `gutter` and `downpipe` respectively. A chimney SHALL
be walked as one element, of kind `chimney`.

#### Scenario: Untabled collection

- **WHEN** a storey array is added to the schema but not to the element-kind table
- **THEN** `npm run typecheck` fails on the table's completeness constraint

#### Scenario: Every kind walked

- **WHEN** a model carries walls, openings, slabs, rooms, stairs with segments, railings, roofs with
  planes, dormers, beams, trusses, gutters, downpipes, chimneys and components
- **THEN** the id walk names each element once with its kind, storey and place, in model order,
  components last

#### Scenario: Roof planes follow their roof

- **WHEN** a roof has two planes
- **THEN** the id walk yields the `roof` node and then a `roof plane` node for each plane, in order,
  each carrying the roof's storey

#### Scenario: Dormers are walked once

- **WHEN** a storey has two dormers
- **THEN** the id walk yields one `dormer` node per dormer and no node for any derived part

#### Scenario: Trusses are walked once

- **WHEN** a storey has two trusses
- **THEN** the id walk yields one `truss` node per truss and no node for a derived chord or collar

#### Scenario: Gutters and downpipes are walked once

- **WHEN** a storey has a gutter and a downpipe
- **THEN** the id walk yields one `gutter` node and one `downpipe` node, each carrying the storey

#### Scenario: Chimneys are walked once

- **WHEN** a storey has two chimneys
- **THEN** the id walk yields one `chimney` node per chimney, each carrying the storey

## ADDED Requirements

### Requirement: Chimney shape

A chimney SHALL have an `id`, an optional `name`, plan `start` and `end` points, a positive
`thickness` across the run, `bottom` and `top` heights relative to the storey floor, and a
`justification` of `centre`, `left` or `right`. Either height MAY be above or below the storey, so
one stack can start inside the building and finish above its roof. The footprint SHALL be the run
by `thickness`, on the side `justification` names. A chimney MAY carry a `cap` — a `projection`
that MAY be 0 and a positive `thickness`, its upper face at `top` — and MAY carry `pots` — a
positive whole `count`, a positive `diameter` and a positive `height`. It SHALL store no outline,
derived part or predefined type.

#### Scenario: Valid chimney

- **WHEN** a chimney has integer-mm `start`, `end`, `bottom` and `top`, a positive `thickness` and a
  `justification`
- **THEN** schema validation passes

#### Scenario: Capped chimney with pots

- **WHEN** a chimney has `cap: { projection: 75, thickness: 150 }` and
  `pots: { count: 2, diameter: 200, height: 400 }`
- **THEN** schema validation passes

#### Scenario: A flush cap and pots without a cap

- **WHEN** a chimney has `cap: { projection: 0, thickness: 150 }`, or `pots` and no `cap`
- **THEN** schema validation passes

#### Scenario: Negative cap projection

- **WHEN** a chimney's `cap.projection` is below 0
- **THEN** schema validation fails

#### Scenario: Fractional pot count

- **WHEN** a chimney's `pots.count` is not a whole number
- **THEN** schema validation fails

#### Scenario: Chimney reaching below its storey

- **WHEN** a chimney has a negative `bottom`
- **THEN** schema validation passes

#### Scenario: Missing justification

- **WHEN** a chimney omits `justification`
- **THEN** schema validation fails

#### Scenario: Zero thickness

- **WHEN** a chimney has `thickness: 0`
- **THEN** schema validation fails

#### Scenario: Fractional height

- **WHEN** a chimney has `top: 9000.5`
- **THEN** schema validation fails
