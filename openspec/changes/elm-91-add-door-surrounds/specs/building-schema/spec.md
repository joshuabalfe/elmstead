# Spec Delta

## MODIFIED Requirements

### Requirement: Fixed set of element types

The schema SHALL describe a building as one project, one site, one building, optional door and
window components, and at least one storey. Each storey SHALL hold only walls, openings (doors,
windows and roof windows), slabs, rooms, optional stairs, optional railings, optional furnishings,
optional roofs, optional dormers, optional beams, optional trusses, optional gutters, optional
downpipes, optional chimneys, optional canopies, optional surrounds and optional recesses. The schema SHALL carry
`schemaVersion: 1`.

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

#### Scenario: Storey with canopies

- **WHEN** a storey has a valid `canopies` array
- **THEN** schema validation passes

#### Scenario: Storey without canopies

- **WHEN** a storey omits `canopies`
- **THEN** schema validation passes

#### Scenario: Storey with surrounds

- **WHEN** a storey has a valid `surrounds` array
- **THEN** schema validation passes

#### Scenario: Storey without surrounds

- **WHEN** a storey omits `surrounds`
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
be walked as one element, of kind `chimney`. A canopy SHALL be walked as one element, of kind
`canopy`; its corbels SHALL NOT be walked. A surround SHALL be walked as one element, of kind
`surround`; its strips SHALL NOT be walked.

#### Scenario: Untabled collection

- **WHEN** a storey array is added to the schema but not to the element-kind table
- **THEN** `npm run typecheck` fails on the table's completeness constraint

#### Scenario: Every kind walked

- **WHEN** a model carries walls, openings, slabs, rooms, stairs with segments, railings, roofs with
  planes, dormers, beams, trusses, gutters, downpipes, chimneys, canopies and components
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

#### Scenario: Canopies are walked once

- **WHEN** a storey has two canopies with corbels
- **THEN** the id walk yields one `canopy` node per canopy, each carrying the storey, and no node
  for a corbel

#### Scenario: Surrounds are walked once

- **WHEN** a storey has two surrounds
- **THEN** the id walk yields one `surround` node per surround, each carrying the storey, and no
  node for a strip

## ADDED Requirements

### Requirement: Canopy shape

A canopy SHALL have an `id`, an optional `name`, a `wallId`, a `face` of `left` or `right` (looking
from the wall's start towards its end), a non-negative `offsetAlongWall`, a positive `width` along
the wall, a `bottom` height relative to the storey floor (the board's underside), a positive
`projection` out from the face and a positive `depth` (the fascia board's depth up from `bottom`).
It MAY carry `corbels`: a positive `width` along the wall, a positive `drop` below `bottom`, a
positive `projection` out from the face and a non-negative `inset` from each end of the board to
the near corbel edge, describing two identical consoles, one at each end. It SHALL store no
outline, derived part or predefined type.

#### Scenario: Valid canopy

- **WHEN** a canopy has integer-mm `offsetAlongWall`, `width`, `bottom`, `projection` and `depth`,
  a `wallId` and a `face`
- **THEN** schema validation passes

#### Scenario: Canopy with corbels

- **WHEN** a canopy has `corbels: { width: 120, drop: 450, projection: 200, inset: 40 }`
- **THEN** schema validation passes

#### Scenario: Canopy without corbels

- **WHEN** a canopy omits `corbels`
- **THEN** schema validation passes

#### Scenario: Zero projection

- **WHEN** a canopy has `projection: 0`
- **THEN** schema validation fails

#### Scenario: Negative inset

- **WHEN** a canopy's `corbels.inset` is below 0
- **THEN** schema validation fails

#### Scenario: Fractional width

- **WHEN** a canopy has `width: 1500.5`
- **THEN** schema validation fails

#### Scenario: Missing face

- **WHEN** a canopy omits `face`
- **THEN** schema validation fails

## ADDED Requirements

### Requirement: Surround shape

A surround SHALL have an `id`, an optional `name`, a `wallId`, a `face` of `left` or `right`
(looking from the wall's start towards its end), a non-negative `offsetAlongWall`, a positive
`width`, a non-negative `sillHeight` and a positive `height` (the inner rectangle the band frames,
heights relative to the storey floor), a positive `proud` out from the face and a positive
`bandWidth`. The band SHALL be a U of two jambs and a head when `sillHeight` is 0, and a full ring
otherwise. It SHALL store no outline, derived part or predefined type.

#### Scenario: Valid surround

- **WHEN** a surround has integer-mm `offsetAlongWall`, `width`, `sillHeight`, `height`, `proud` and
  `bandWidth`, a `wallId` and a `face`
- **THEN** schema validation passes

#### Scenario: A door surround at the floor

- **WHEN** a surround has `sillHeight: 0`
- **THEN** schema validation passes, and its band is a U (no threshold strip)

#### Scenario: A window surround above the floor

- **WHEN** a surround has a positive `sillHeight`
- **THEN** schema validation passes, and its band is a full ring

#### Scenario: Zero proud

- **WHEN** a surround has `proud: 0`
- **THEN** schema validation fails

#### Scenario: Zero band width

- **WHEN** a surround has `bandWidth: 0`
- **THEN** schema validation fails

#### Scenario: Fractional band width

- **WHEN** a surround has `bandWidth: 200.5`
- **THEN** schema validation fails

#### Scenario: Missing face

- **WHEN** a surround omits `face`
- **THEN** schema validation fails
