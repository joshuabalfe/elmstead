# Spec Delta

## MODIFIED Requirements

### Requirement: Fixed set of element types

The schema SHALL describe a building as one project, one site, one building, optional door and
window components, and at least one storey. Each storey SHALL hold only walls, openings (doors,
windows and roof windows), slabs, rooms, optional stairs, optional railings, optional furnishings,
optional roofs, optional dormers, optional beams, optional trusses, optional gutters and optional
downpipes. The schema SHALL carry `schemaVersion: 1`.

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

### Requirement: Element kind table

The id walk, revision validation and the diff SHALL take the storey collections and element kinds
they handle from one table beside the schema. A storey array added to the schema without a table
entry SHALL be a type error. The table SHALL yield the id walk's nodes in model order, components
last. A roof's planes SHALL be walked as its children, directly after it, as a stair's segments
are. A dormer SHALL be walked as one element of kind `dormer`; its derived parts SHALL NOT be
walked. A beam and a truss SHALL each be walked as one element, of kind `beam` and `truss`
respectively; a truss's derived chords and collar SHALL NOT be walked. A gutter and a downpipe
SHALL each be walked as one element, of kind `gutter` and `downpipe` respectively.

#### Scenario: Untabled collection

- **WHEN** a storey array is added to the schema but not to the element-kind table
- **THEN** `npm run typecheck` fails on the table's completeness constraint

#### Scenario: Every kind walked

- **WHEN** a model carries walls, openings, slabs, rooms, stairs with segments, railings, roofs with
  planes, dormers, beams, trusses, gutters, downpipes and components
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

## ADDED Requirements

### Requirement: Gutter shape

A gutter SHALL have an `id`, an optional `name`, plan `start` and `end` points, `startBase` and
`endBase` heights relative to the storey floor (the outside underside at each end), a positive
outside `width`, a positive outside `depth` and a positive wall `thickness`. It SHALL drain to its
`end`. It SHALL carry an optional `outletId`, the id of the wall opening it drains through. The
`width` SHALL be horizontal and centred on the plan line. It SHALL store no other height, outline or
derived part.

#### Scenario: Valid gutter

- **WHEN** a gutter has integer-mm `start`, `end`, `startBase` and `endBase` and positive `width`,
  `depth` and `thickness`
- **THEN** schema validation passes

#### Scenario: Gutter with an outlet

- **WHEN** a gutter has `outletId: "hole-front"`
- **THEN** schema validation passes

#### Scenario: Missing thickness

- **WHEN** a gutter omits `thickness`
- **THEN** schema validation fails

#### Scenario: Zero depth

- **WHEN** a gutter has `depth: 0`
- **THEN** schema validation fails

#### Scenario: Fractional height

- **WHEN** a gutter has `startBase: 600.5`
- **THEN** schema validation fails

### Requirement: Downpipe shape

A downpipe SHALL have an `id`, an optional `name`, a plan `at` point, `top` and `bottom` heights
relative to the storey floor, a positive outside `diameter` and a positive wall `thickness`. It
SHALL be vertical. It SHALL carry an optional `outletId`, the id of the wall opening it collects
from. Either height MAY be above or below the storey, so a pipe can reach other storeys. It SHALL
store no other height, outline or derived part.

#### Scenario: Valid downpipe

- **WHEN** a downpipe has an integer-mm `at`, `top` and `bottom`, and positive `diameter` and
  `thickness`
- **THEN** schema validation passes

#### Scenario: Downpipe below its storey

- **WHEN** a downpipe has a negative `bottom`
- **THEN** schema validation passes

#### Scenario: Missing diameter

- **WHEN** a downpipe omits `diameter`
- **THEN** schema validation fails

#### Scenario: Fractional diameter

- **WHEN** a downpipe has `diameter: 68.5`
- **THEN** schema validation fails

### Requirement: A raised doorway is a hole

A door with `doorway: true` SHALL be allowed a `sillHeight` above 0. Such an opening SHALL be an
unfilled hole in its wall, with no component, swing, leaf or frame, and no schema field beyond a
doorway's.

#### Scenario: Hole in a parapet

- **WHEN** a doorway has `sillHeight: 450` and `height: 100`
- **THEN** schema validation passes
