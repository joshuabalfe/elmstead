# building-schema Specification

## Purpose

The building JSON contract: a small zod schema (`src/schema/schema.ts`) that every model must pass
before anything downstream runs, exported as JSON Schema for other tools.

## Requirements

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

### Requirement: Strict objects

Every schema object SHALL reject unknown fields, so a misspelt field is an error rather than being
ignored.

#### Scenario: Misspelt field

- **WHEN** a wall has `thicknes` instead of `thickness`
- **THEN** schema validation fails on that wall

### Requirement: Integer millimetre lengths

Every authored length SHALL be an integer number of millimetres. Thickness, height and width of
walls, openings, slabs, stair flights and landings, frames and glazing bars SHALL be positive;
`offsetAlongWall` and `sillHeight` SHALL be non-negative. Angles SHALL be finite numbers of degrees.
Derived lengths, such as a stair's riser height and going, MAY be fractional.

#### Scenario: Fractional length

- **WHEN** a wall's thickness is `200.5`
- **THEN** schema validation fails

#### Scenario: Zero thickness

- **WHEN** a wall's thickness is `0`
- **THEN** schema validation fails

#### Scenario: Fractional derived stair length

- **WHEN** a 3050 mm rise is divided into 16 risers
- **THEN** the derived riser height is 190.625 mm and schema validation of the authored stair passes

### Requirement: Kebab-case ids

Every project, site, building, storey, element and component SHALL have an id matching
`^[a-z0-9]+(-[a-z0-9]+)*$`.

#### Scenario: Upper-case id

- **WHEN** a wall's id is `Wall-North`
- **THEN** schema validation fails with a message saying ids are lower-case kebab-case

### Requirement: Walls

A wall SHALL be straight, from `start` to `end`, with a `justification` of `centre`, `left` or
`right` relative to that line, looking from start to end. Its top SHALL be either a flat `height` or
a `profile` top edge, exactly one of the two.

#### Scenario: Unknown justification

- **WHEN** a wall has `justification: "middle"`
- **THEN** schema validation fails

#### Scenario: Flat wall

- **WHEN** a wall has a `height` and no `profile`
- **THEN** schema validation passes

#### Scenario: Pitched wall

- **WHEN** a wall has a `profile` and no `height`
- **THEN** schema validation passes

#### Scenario: Both height and profile

- **WHEN** a wall has both a `height` and a `profile`
- **THEN** schema validation fails

#### Scenario: Neither height nor profile

- **WHEN** a wall has neither a `height` nor a `profile`
- **THEN** schema validation fails

### Requirement: Openings

An opening SHALL be a `door`, a `window` or a `roofWindow` (see _Roof window shape_), discriminated
by `kind`, and MAY name its design by `componentId`. A door or window SHALL name its host wall by
`wallId` and have an `offsetAlongWall`, `width`, `height` and `sillHeight`. A door MAY have a
`swing` of `{ hinge: start|end, side: left|right }`, or `doorway: true` for an opening with no leaf,
component or swing, or `sliding: true` for a leaf that slides in tracks: no swing arc on the plan
and a sliding operation in the IFC (`DOUBLE_DOOR_SLIDING` for a set of leaves, `SLIDING_TO_LEFT` for one). `sliding` SHALL exclude `swing` and `doorway`. A door MAY have `rolling: true` for a roller
shutter: a slatted curtain that rolls up into the head, drawn as a curtain line with no swing arc
on the plan and written with the `ROLLINGUP` operation in the IFC. `rolling` SHALL exclude
`swing`, `doorway` and `sliding`. A window MAY
have a `reveal` of `{ face: left|right, angle }` and MAY have `externalSill: false` to turn off its
default external sill.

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

#### Scenario: Sliding door

- **WHEN** a door has `sliding: true`
- **THEN** schema validation passes; the plan draws its leaves in tracks without a swing arc and
  the IFC operation is a sliding one (`DOUBLE_DOOR_SLIDING` with more than one leaf)

#### Scenario: Sliding door with a swing

- **WHEN** a door has `sliding: true` and a `swing`
- **THEN** schema validation fails, because a sliding leaf has no handing

#### Scenario: Sliding doorway

- **WHEN** a door has `sliding: true` and `doorway: true`
- **THEN** schema validation fails, because a doorway has no leaf to slide

#### Scenario: Rolling door

- **WHEN** a door has `rolling: true`
- **THEN** schema validation passes; the plan draws a curtain line without a swing arc and the IFC
  operation is `ROLLINGUP`

#### Scenario: Rolling door with a swing

- **WHEN** a door has `rolling: true` and a `swing`
- **THEN** schema validation fails, because a rolling curtain has no handing

#### Scenario: Rolling doorway

- **WHEN** a door has `rolling: true` and `doorway: true`
- **THEN** schema validation fails, because a doorway has no curtain to roll

#### Scenario: Rolling and sliding

- **WHEN** a door has `rolling: true` and `sliding: true`
- **THEN** schema validation fails, because a door has one operation

#### Scenario: Door without rolling

- **WHEN** a door omits `rolling`
- **THEN** schema validation, the plan and the IFC are exactly as before

### Requirement: Slabs and rooms

A slab SHALL have an outline, a thickness and an `elevationOffset` for its top relative to the
storey, and MAY have a `material` (see Slab material). A room SHALL have a non-empty name and an
outline. Outlines SHALL be open polygons of at least three points.

#### Scenario: Two-point outline

- **WHEN** a room outline has two points
- **THEN** schema validation fails

### Requirement: External storey

A storey MAY represent external ground: its elevation MAY be below the building's ground floor
(negative), it MAY have no rooms, and it MAY hold external works such as a ground slab and a stair
climbing to the lowest internal storey. The schema SHALL validate such a storey like any other.

#### Scenario: Below-grade storey with a stair to the ground floor

- **WHEN** a storey at -450 mm has a stair whose `toStoreyId` is the ground storey at 0 mm
- **THEN** schema validation passes

#### Scenario: External storey without rooms

- **WHEN** a storey has empty `walls`, `openings` and `rooms` arrays and a ground slab
- **THEN** schema validation passes

### Requirement: Half-landing storey

A storey MAY represent a half landing between two floors: its elevation MAY lie between theirs, it
MAY have no rooms, and its slab MAY be the landing. A stair from the floor below MAY climb to it and
another MAY climb on from it to the floor above. Walls and openings at the landing's level MAY stand
on it. The schema SHALL validate such a storey like any other.

#### Scenario: Stair split at a half-landing storey

- **WHEN** a ground storey at 0 mm has a stair to a half-landing storey at 1641 mm, which has a stair to a first floor at 3100 mm
- **THEN** schema validation and the model checks pass

#### Scenario: Half-landing storey without rooms

- **WHEN** a half-landing storey has a landing slab, walls and a stair, and an empty `rooms` array
- **THEN** schema validation passes

#### Scenario: Split-level walls stand on the half landing

- **WHEN** a wall stands on a half-landing storey at 1641 mm with a height of 2909 mm
- **THEN** its base is at 1641 mm and its top at 4550 mm, and it does not reach down to the floor below

#### Scenario: Landing segment still available

- **WHEN** a stair has flight, landing and flight segments and climbs straight from one floor to the next
- **THEN** schema validation passes, and the landing needs no storey of its own

### Requirement: Slab material

A slab MAY have a `material` of `concrete`, `ground`, `paving`, `grass` or `soil`, defaulting to
`concrete` when omitted. The material SHALL only select the slab's presentation colour and SHALL NOT
change its geometry.

#### Scenario: Ground material accepted

- **WHEN** a slab has `material: "ground"`
- **THEN** schema validation passes

#### Scenario: Paving material accepted

- **WHEN** a slab has `material: "paving"`
- **THEN** schema validation passes

#### Scenario: Grass material accepted

- **WHEN** a slab has `material: "grass"`
- **THEN** schema validation passes

#### Scenario: Soil material accepted

- **WHEN** a slab has `material: "soil"`
- **THEN** schema validation passes

#### Scenario: Material omitted

- **WHEN** a slab omits `material`
- **THEN** schema validation passes and consumers treat the slab as `concrete`

#### Scenario: Unknown material rejected

- **WHEN** a slab has `material: "timber"`
- **THEN** schema validation fails

### Requirement: Components describe designs, not sizes

Door components SHALL have an id, a name, an optional `frame` (`width`) and optional `glazing`:
`columns` and `rows` as positive ratios (at least one each), a `barWidth`, an optional
`solidHeight`, an optional `railWidth` (the width of the leaf's two side stiles and head rail,
and of the default bottom rail when `solidHeight` is omitted; 100 mm without it), and an optional
`rowColumns`: one column-ratio array per row, the same length as `rows`, each entry positive
ratios (at least one). Window components SHALL have an id, a name, an
optional `frame` (`width`) and optional `glazing`: `columns` and `rows` as positive ratios (at
least one each), a `barWidth`, and an optional `rowColumns`: one column-ratio array per row, the
same length as `rows`, each entry positive ratios (at least one). When `rowColumns` is present,
row i SHALL divide by `rowColumns[i]`; when absent, every row SHALL divide by `columns` — on a
sliding door, whose `columns` name its leaves, a row without an entry is a single pane within
each leaf. Sizes SHALL belong to the openings, not the components.

#### Scenario: Glazing with no columns

- **WHEN** a window component's glazing has `columns: []`
- **THEN** schema validation fails

#### Scenario: Door glazing with no rows

- **WHEN** a door component's glazing has `rows: []`
- **THEN** schema validation fails

#### Scenario: Door glazing without a solid height

- **WHEN** a door component's glazing omits `solidHeight` and `railWidth`
- **THEN** schema validation passes and consumers use the 100 mm bottom rail as the solid height
  below the glass

#### Scenario: Door with a frame and glazing

- **WHEN** a door component has both a `frame` and `glazing`
- **THEN** schema validation passes

#### Scenario: Per-row columns divide each row by its own ratios

- **WHEN** a window component's glazing has `rows: [1400, 300, 300]`, `columns: [1, 1, 1, 1]`
  and `rowColumns: [[1, 1, 1, 1], [1, 1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 1, 1, 1]]`
- **THEN** schema validation passes, and the window's division gives the bottom row four
  panes and each top row eight, the vertical bars spanning only their own row

#### Scenario: rowColumns must match the row count

- **WHEN** a window component's glazing has three `rows` but two `rowColumns` entries
- **THEN** schema validation fails

#### Scenario: Without rowColumns every row shares columns

- **WHEN** a window component's glazing omits `rowColumns`
- **THEN** schema validation passes and every row divides by `columns`, the division
  identical to the same glazing before `rowColumns` existed

#### Scenario: Door glazing per-row columns

- **WHEN** a door component's glazing has `rows: [1, 1]`, `columns: [1, 1, 1, 1]` and
  `rowColumns: [[1, 1], [1, 1]]`
- **THEN** schema validation passes; on a sliding door each leaf's glass divides into two
  columns and two rows (four panes per leaf), on a non-sliding door the whole leaf's glass does

#### Scenario: Door rowColumns must match the row count

- **WHEN** a door component's glazing has two `rows` but one `rowColumns` entry
- **THEN** schema validation fails

#### Scenario: Door glazing railWidth

- **WHEN** a door component's glazing has `railWidth: 50`
- **THEN** schema validation passes and the leaf's stiles and head rail are 50 mm wide

#### Scenario: Door glazing without railWidth

- **WHEN** a door component's glazing omits `railWidth`
- **THEN** schema validation passes and the leaf's framework is 100 mm wide, as before

#### Scenario: Default bottom rail follows railWidth

- **WHEN** a door component's glazing has `railWidth: 50` and omits `solidHeight`
- **THEN** the solid lower leaf is 50 mm high, the rail width

### Requirement: Door component material

A door component MAY have a `material` of `wood` or `pvc`, defaulting to `wood` when omitted. The
material SHALL select the door's presentation colour only and SHALL NOT change its geometry, frame,
glazing or panels.

#### Scenario: PVC material accepted

- **WHEN** a door component has `material: "pvc"`
- **THEN** schema validation passes

#### Scenario: Material omitted

- **WHEN** a door component omits `material`
- **THEN** schema validation passes and consumers treat the door as `wood`

#### Scenario: Unknown material rejected

- **WHEN** a door component has `material: "metal"`
- **THEN** schema validation fails

### Requirement: Exported JSON Schema

`schema/building.schema.json` SHALL be the zod schema exported as JSON Schema (draft 2020-12) by
`npm run schema`. The test suite SHALL fail if the committed file differs from a fresh export.

#### Scenario: Schema changed without regenerating

- **WHEN** `src/schema/schema.ts` changes and `npm run schema` is not run
- **THEN** `npm test` fails on the stale JSON Schema

### Requirement: Splayed reveals

A window's `reveal` SHALL splay both jambs at `angle` degrees off square, from the middle of the
wall's thickness to the named `face`, looking from the wall's start to its end. The head, the sill
and the reveal from the middle to the other face SHALL stay square. The window's `width` SHALL be its
width in the middle of the wall. `angle` SHALL be more than 0 and less than 90.

#### Scenario: Width at the splayed face

- **WHEN** a 1200 mm window in a 400 mm wall has a 45° reveal
- **THEN** the opening is 1200 mm wide from the other face to the middle of the wall and 1600 mm wide at the splayed face

#### Scenario: Square reveal angle

- **WHEN** a window's reveal angle is `0`
- **THEN** schema validation fails

#### Scenario: Right-angle reveal

- **WHEN** a window's reveal angle is `90`
- **THEN** schema validation fails

### Requirement: Stair shape

A stair SHALL have an id, an optional name, a `toStoreyId` and one or more segments in bottom-to-top
order. A segment SHALL be a flight, a landing or a winder, discriminated by `kind`. A flight SHALL have
`start`, `end`, `width` and an integer `risers` of at least 2. A landing SHALL have an `outline` and
a positive `thickness`. A winder SHALL have an `outline`, a `pivot`, an `entry` and an integer
`risers` of at least 2. A winder MAY be the first segment, the last segment, or both.

#### Scenario: Unknown segment kind

- **WHEN** a stair segment has `kind: "spiral"`
- **THEN** schema validation fails

#### Scenario: Flight with one riser

- **WHEN** a stair flight has `risers: 1`
- **THEN** schema validation fails

#### Scenario: Landing with two points

- **WHEN** a stair landing outline has two points
- **THEN** schema validation fails

#### Scenario: Valid half-turn stair

- **WHEN** a stair has flight, landing and flight segments in that order
- **THEN** schema validation passes

#### Scenario: Winder with one riser

- **WHEN** a stair winder has `risers: 1`
- **THEN** schema validation fails

#### Scenario: Winder with two points

- **WHEN** a stair winder outline has two points
- **THEN** schema validation fails

#### Scenario: Winder without a pivot

- **WHEN** a stair winder has no `pivot`
- **THEN** schema validation fails

#### Scenario: Valid winding stair

- **WHEN** a stair has a winder segment followed by a flight segment
- **THEN** schema validation passes

#### Scenario: Valid closing winding stair

- **WHEN** a stair has a flight segment followed by a winder segment
- **THEN** schema validation passes

#### Scenario: Valid stair winding at both ends

- **WHEN** a stair has a winder, a flight and a winder in that order
- **THEN** schema validation passes

### Requirement: Stair elevations are derived

A stair SHALL NOT store elevations, riser height or going. Its bottom SHALL be its containing
storey's elevation and its top SHALL be the elevation of the storey named by `toStoreyId`.
Intermediate levels SHALL follow from the ordered segments and the flights' and winders' riser
counts. Going SHALL be a flight's plan run divided by its risers minus one.

#### Scenario: Half landing height

- **WHEN** a stair rises 3050 mm over two flights of 8 risers each
- **THEN** the riser height is 190.625 mm and the landing is 1525 mm above the lower storey

#### Scenario: Going from the plan run

- **WHEN** a flight has 8 risers and a 1865 mm plan run
- **THEN** its going is 1865/7 mm, about 266.43 mm

#### Scenario: Uneven riser split still reaches the target

- **WHEN** a stair from a storey at 0 to a storey at 3050 mm has flights of 9 and 7 risers with a landing between them
- **THEN** the riser height is 190.625 mm, the landing is 1715.625 mm up, and walking the segments ends at 3050 mm

#### Scenario: Rounding the riser would miss the target

- **WHEN** the derived riser height is rounded to a whole millimetre before the levels are walked
- **THEN** the stair top is 3056 mm, not the target storey's 3050 mm, which is why derived lengths stay fractional

#### Scenario: Winder risers share the rise

- **WHEN** a stair rises 2200 mm over a winder of 3 risers followed by a flight of 8 risers
- **THEN** the riser height is 200 mm, the winder's last tread is 600 mm up, and the flight starts from 600 mm

#### Scenario: Closing winder risers share the rise

- **WHEN** a stair rises 1950 mm over a winder of 3 risers, a flight of 4 risers and a closing winder of 3 risers
- **THEN** the riser height is 195 mm, the first winder's last tread is 585 mm up, the flight starts from 585 mm, the closing winder's first tread is 1365 mm up, its last tread is 1755 mm up, and the stair ends at 1950 mm

### Requirement: Pitched wall top edge

A wall's `profile` SHALL be an open polyline of at least two `{ along, up }` points giving its top
edge from the wall's start to its end, measured up from the storey elevation. `along` SHALL be a
non-negative integer strictly increasing along the edge; `up` SHALL be a non-negative integer, and
the profile SHALL rise above the floor somewhere (at least one `up` greater than 0).

#### Scenario: Gable top edge

- **WHEN** a wall's profile is `{along: 0, up: 1200}`, `{along: 4512, up: 2600}`, `{along: 9025, up: 1200}`
- **THEN** schema validation passes

#### Scenario: Profile with one point

- **WHEN** a wall's `profile` has a single point
- **THEN** schema validation fails

#### Scenario: Along not increasing

- **WHEN** a wall's profile has two points with equal `along`
- **THEN** schema validation fails

#### Scenario: Fractional up

- **WHEN** a profile point's `up` is `1200.5`
- **THEN** schema validation fails

#### Scenario: Gable running to the floor

- **WHEN** a wall's profile is `{along: 0, up: 0}`, `{along: 2000, up: 3200}`, `{along: 4000, up: 0}`
- **THEN** schema validation passes

#### Scenario: Profile that never rises

- **WHEN** every point of a wall's profile has `up: 0`
- **THEN** schema validation fails

### Requirement: Railing shape

A railing SHALL have an id, an optional name, `start` and `end` points, a positive `height`, and
optional non-negative `startBase` and `endBase` offsets from the storey floor. It SHALL be a
straight run from `start` to `end`, and `height` SHALL be the height of the top of the rail above
the walking surface. A railing SHALL NOT store any other elevation. It SHALL have an optional
`mounting` of `free-standing` (the default when omitted) or `wall`; a wall-mounted railing SHALL
have no posts.

#### Scenario: Negative base

- **WHEN** a railing's `startBase` is `-100`
- **THEN** schema validation fails

#### Scenario: Zero height

- **WHEN** a railing's `height` is `0`
- **THEN** schema validation fails

#### Scenario: Wall-mounted railing

- **WHEN** a railing has `mounting: "wall"`
- **THEN** schema validation passes and its derived geometry has no posts

#### Scenario: Omitted mounting

- **WHEN** a railing omits `mounting`
- **THEN** schema validation passes and its mounting is `free-standing`

#### Scenario: Unknown mounting

- **WHEN** a railing's `mounting` is `"bolted"`
- **THEN** schema validation fails

### Requirement: Railing base offsets

`startBase` and `endBase` SHALL be the walking surface at each end. An omitted base SHALL be 0.
Equal effective bases SHALL mean a level guard; different effective bases SHALL mean a sloped
handrail.

#### Scenario: Level railing

- **WHEN** a railing omits both bases
- **THEN** schema validation passes and both effective bases are 0

#### Scenario: Sloped railing

- **WHEN** a railing's `endBase` is 600 mm and its `startBase` is omitted
- **THEN** schema validation passes, the stored `endBase` is 600 and the omitted start base is effective 0

#### Scenario: Raised level railing

- **WHEN** a railing gives `startBase: 1525` and `endBase: 1525`
- **THEN** schema validation passes and the effective bases are equal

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

### Requirement: Winder treads are derived

A winder's treads SHALL NOT be stored. A winder with N risers SHALL have N treads, one in each of N
sectors that fan out from its `pivot` and divide the angle between its entry and exit edges into
equal parts. An opening winder's tread k SHALL be at k risers above the winder's base, so its top is
N risers up and its last tread is the level the following flight starts from. A closing winder's
tread k SHALL be at k−1 risers above the winder's base, so its first tread is the level the preceding
flight arrives at and its last tread is one riser below its top; the final riser at its exit edge
steps onto the storey above.

#### Scenario: Quarter-turn fan

- **WHEN** a winder with 3 risers turns through 90° about its pivot
- **THEN** it has three treads, with fan lines 30° and 60° from its entry edge, and its last tread is 3 risers up

#### Scenario: Fan line through a corner

- **WHEN** a fan line ends exactly on an outline corner, as the 45° line of a two-riser winder on a square does
- **THEN** the two treads on either side share that corner as one point, and no tread repeats a point

#### Scenario: Sector containing an outline corner

- **WHEN** a fan line leaves one side of a square winder outline and the next leaves the adjacent side
- **THEN** the tread between them includes the outline's corner, so the treads together cover the outline exactly

#### Scenario: Closing winder treads

- **WHEN** a closing winder with 3 risers has its base at 1365 mm
- **THEN** its three treads are at 1365 mm, 1560 mm and 1755 mm, and its top is at 1950 mm

#### Scenario: Closing winder's final riser

- **WHEN** a closing winder ends a stair whose upper storey is at 1950 mm and whose riser height is 195 mm
- **THEN** its last tread is at 1755 mm and the final riser at its exit edge reaches the storey at 1950 mm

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
measured above the host plane's top surface at the front face, MAY name a window `componentId`, and
MAY have `externalSill: false` to turn off its default external sill. It SHALL be centred across the
front wall. It SHALL NOT carry an `offsetAlongWall`, `wallId`, `reveal` or `swing`.

#### Scenario: Component and sill

- **WHEN** a dormer window has `componentId`, `width` 900, `height` 1200 and `sillHeight` 300
- **THEN** schema validation passes

#### Scenario: Window with a wall

- **WHEN** a dormer window carries a `wallId`
- **THEN** schema validation fails, because the strict object does not define it

#### Scenario: Negative sill

- **WHEN** a dormer window has `sillHeight: -1`
- **THEN** schema validation fails

#### Scenario: External sill switched off

- **WHEN** a dormer window has `externalSill: false`
- **THEN** schema validation passes

### Requirement: Dormer placement and derived parts

A dormer SHALL be placed in its host plane's frame: X along the eaves from the eaves line's
`start`, Y up the slope. Its front wall's outer face SHALL stand at (`offsetAlongEaves`,
`offsetUpSlope`) on the plane's top surface. The opening SHALL be the `width` × `depth` rectangle
from `offsetUpSlope` up the slope, ending where the dormer roof meets the host roof; there is no
back wall. The front wall, two cheeks, dormer roof and window SHALL be derived, never stored.

#### Scenario: Front wall up a 45° slope

- **WHEN** a dormer with `offsetUpSlope` 1000 and `depth` 1500 sits on a 200 mm plane with
  `eavesHeight` 2500 and a 45° pitch
- **THEN** its front wall's outer face stands 2500 + 1000 × sin 45° + 200 × cos 45° ≈ 3348 mm
  above the floor, where its eave datum is; the wall itself runs down to the floor, and its opening
  runs from 1000 to 2500 mm up the slope

#### Scenario: Derived part ids

- **WHEN** a dormer with id `dormer-attic` is placed
- **THEN** its front wall, start cheek, end cheek, roof and window have the derived ids
  `dormer-attic#front`, `dormer-attic#cheek-start`, `dormer-attic#cheek-end`,
  `dormer-attic#roof` and `dormer-attic#window`

#### Scenario: Derived ids are not model ids

- **WHEN** the model's id walk visits a dormer
- **THEN** it yields only the dormer's own id, not its derived part ids

### Requirement: Beam shape

A beam SHALL have an `id`, an optional `name`, plan `start` and `end` points, `startTop` and
`endTop` heights relative to the storey floor, a positive `width` across the run and a positive
`depth` square to the top face. The `width` SHALL be horizontal and centred on the plan line. It
SHALL store no other height, outline or derived part.

#### Scenario: Valid beam

- **WHEN** a beam has integer-mm `start`, `end`, `startTop` and `endTop` and positive `width` and
  `depth`
- **THEN** schema validation passes

#### Scenario: Missing depth

- **WHEN** a beam omits `depth`
- **THEN** schema validation fails

#### Scenario: Zero width

- **WHEN** a beam has `width: 0`
- **THEN** schema validation fails

#### Scenario: Fractional height

- **WHEN** a beam has `startTop: 2400.5`
- **THEN** schema validation fails

### Requirement: Truss shape

A truss SHALL have an `id`, an optional `name`, plan `start`, `end` and `apex` points, `baseTop`
and `apexTop` heights for the top chords' top faces relative to the storey floor, a `collarTop` for
the collar's top face relative to the storey floor, and positive `width` and `depth`. All three
members SHALL share the `width`, centred on the truss's vertical plane, and their `depth` SHALL be
square to their own top faces. It SHALL store no member positions, member list or derived part.

#### Scenario: Valid truss

- **WHEN** a truss has integer-mm points and heights and positive `width` and `depth`
- **THEN** schema validation passes

#### Scenario: Missing apex

- **WHEN** a truss omits `apex`
- **THEN** schema validation fails

#### Scenario: Zero depth

- **WHEN** a truss has `depth: 0`
- **THEN** schema validation fails

#### Scenario: Unknown member field

- **WHEN** a truss carries a `members` array
- **THEN** schema validation fails, because the strict object does not define it

### Requirement: External window sills

A wall window and a dormer window SHALL have an external sill by default. `externalSill: false`
SHALL suppress it; omitting the field or giving `externalSill: true` SHALL leave it on. The field
SHALL be a boolean and SHALL NOT appear on a roof window.

#### Scenario: Sill by default

- **WHEN** a wall window omits `externalSill`
- **THEN** schema validation passes and the window has an external sill

#### Scenario: Sill suppressed

- **WHEN** a wall window has `externalSill: false`
- **THEN** schema validation passes and the window has no external sill

#### Scenario: Dormer window sill

- **WHEN** a dormer's window has `externalSill: false`
- **THEN** schema validation passes and that window has no external sill

#### Scenario: Roof window has no sill

- **WHEN** a roof window carries `externalSill`
- **THEN** schema validation fails, because the strict object does not define it

#### Scenario: Non-boolean sill

- **WHEN** a wall window has `externalSill: "yes"`
- **THEN** schema validation fails

### Requirement: Default window frame

A window, roof window or dormer window SHALL have a 50 mm frame, the same width all round, when its
design does not specify a `frame`: either the window has no `componentId`, or its component has no
`frame`. A design's own `frame` SHALL always be used instead. The default SHALL lie inside the
window's width and height as a design's frame does. The schema SHALL NOT change, and a window SHALL
NOT be able to opt out.

#### Scenario: Window with no component

- **WHEN** a window has no `componentId`
- **THEN** it divides into a 50 mm frame around a single pane

#### Scenario: Component with no frame

- **WHEN** a window's component has glazing bars but no `frame`
- **THEN** the window has a 50 mm frame, and the bars divide what is inside it

#### Scenario: Component with a frame

- **WHEN** a window's component has a 100 mm frame
- **THEN** the window has a 100 mm frame and no default

### Requirement: Ground level

The building MAY have a `groundLevel`: the level of the ground against the building, in integer
millimetres on the same datum as storey `elevation`. It MAY be negative. When omitted it SHALL mean
0, the building's zero. It SHALL be a single level for the whole building, and it SHALL NOT change
any geometry.

#### Scenario: Ground level accepted

- **WHEN** the building has `groundLevel: -450`
- **THEN** schema validation passes

#### Scenario: Ground level omitted

- **WHEN** the building omits `groundLevel`
- **THEN** schema validation passes and consumers treat the ground level as 0

#### Scenario: Fractional ground level rejected

- **WHEN** the building has `groundLevel: -450.5`
- **THEN** schema validation fails

#### Scenario: Unknown building field rejected

- **WHEN** the building has a field the schema does not define, such as `terrain`
- **THEN** schema validation fails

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

### Requirement: A wall may have a covering on one face

A wall SHALL accept an optional `covering` with a `face` of `left` or `right` (looking from the
wall's start towards its end), a `colour` as a six-digit `#rrggbb` hex string, and an optional
positive `thickness` in millimetres defaulting to 15. A wall without `covering` SHALL be unaffected.
An unknown field in `covering`, a colour that is not six hex digits, or a non-positive thickness
SHALL be rejected.

#### Scenario: A covered wall is accepted

- **WHEN** a wall has `covering: { face: "right", colour: "#7b8c4c" }`
- **THEN** the model parses, and the covering's thickness is 15 mm

#### Scenario: A bad colour is rejected

- **WHEN** a wall has `covering: { face: "left", colour: "green" }`
- **THEN** the model fails to parse, naming the covering's colour

#### Scenario: A wall with no covering is unchanged

- **WHEN** a wall has no `covering`
- **THEN** it parses as before and its IFC output is unchanged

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

### Requirement: Wall material

A wall MAY have a `material` of `stone`, `brick` or `timber`. The material SHALL only select the
wall's presentation (its IFC colour, plan hatch and viewer patterns) and SHALL NOT change its
geometry. A wall without `material` SHALL be unaffected. An unknown material SHALL be rejected.

#### Scenario: Stone material accepted

- **WHEN** a wall has `material: "stone"`
- **THEN** schema validation passes

#### Scenario: Timber material accepted

- **WHEN** a wall has `material: "timber"`
- **THEN** schema validation passes

#### Scenario: Unknown material rejected

- **WHEN** a wall has `material: "concrete"`
- **THEN** schema validation fails

#### Scenario: Material omitted

- **WHEN** a wall omits `material`
- **THEN** it parses as before and its IFC output is unchanged

#### Scenario: Material and covering together

- **WHEN** a wall has both a `material` and a `covering`
- **THEN** schema validation passes: the material is the wall's substance, the covering a finish on one face

### Requirement: Canopy shape

A canopy SHALL have an `id`, an optional `name`, a `wallId`, a `face` of `left` or `right` (looking
from the wall's start towards its end), an `offsetAlongWall` (signed: negative where the board
overruns the wall's start onto an adjoining coplanar face, as a surround's band may), a positive
`width` along the wall, a `bottom` height relative to the storey floor (the board's underside), a positive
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

#### Scenario: Board overrunning the wall's start

- **WHEN** a canopy has a negative `offsetAlongWall`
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

### Requirement: Door leaf position

A door MAY set `leafAt: { face: left|right, setback? }`, with `setback` a non-negative length that
defaults to 0. It places the leaf's body against that face of its wall, `setback` back from it. A
doorway SHALL NOT set `leafAt`. A door without it SHALL keep its leaf centred in the wall.

#### Scenario: Rolling door at the inner face

- **WHEN** a door has `rolling: true` and `leafAt: { face: "left" }`
- **THEN** schema validation passes

#### Scenario: Hinged door set back

- **WHEN** a hinged door has `leafAt: { face: "right", setback: 100 }`
- **THEN** schema validation passes

#### Scenario: Doorway with a leaf position

- **WHEN** a door with `doorway: true` sets `leafAt`
- **THEN** schema validation fails with "a doorway has no leaf to place with leafAt"
