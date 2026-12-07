# Spec Delta

## MODIFIED Requirements

### Requirement: Unique ids across the model

Every id-bearing node SHALL have an id unique across the project, site, building, storeys, walls,
openings, slabs, rooms, stairs, stair flights, stair landings, stair winders, railings, furnishings,
roofs, roof planes, dormers, beams, trusses, gutters, downpipes and components. A duplicate SHALL be an ERROR against
that id whose message names both kinds involved.

#### Scenario: Element and component share an id

- **WHEN** a window component and a wall have the same id
- **THEN** the checks report an ERROR against that id saying it is used by a wall and a window component

#### Scenario: Duplicate room ids

- **WHEN** two rooms on one storey have the same id
- **THEN** the checks report an ERROR against that id saying it is used by two rooms, instead of writing IFC with duplicate GlobalIds

#### Scenario: Duplicate component ids

- **WHEN** a door component and a window component share an id
- **THEN** the checks report an ERROR "component id is used twice" against that id

#### Scenario: Flight and wall share an id

- **WHEN** a stair flight and a wall have the same id
- **THEN** the checks report an ERROR against that id saying it is used by a wall and a stair flight

#### Scenario: Duplicate landing ids

- **WHEN** two stair landings have the same id
- **THEN** the checks report an ERROR against that id saying it is used by two stair landings

#### Scenario: Winder and flight share an id

- **WHEN** a stair winder and a stair flight have the same id
- **THEN** the checks report an ERROR against that id saying it is used by a stair winder and a stair flight

#### Scenario: Railing and wall share an id

- **WHEN** a railing and a wall have the same id
- **THEN** the checks report an ERROR against that id saying it is used by a wall and a railing

#### Scenario: Furnishing and room share an id

- **WHEN** a furnishing and a room have the same id
- **THEN** the checks report an ERROR against that id saying it is used by a room and a furnishing

#### Scenario: Roof plane and slab share an id

- **WHEN** a roof plane and a slab have the same id
- **THEN** the checks report an ERROR against that id saying it is used by a slab and a roof plane

#### Scenario: Roof and its plane share an id

- **WHEN** a roof and one of its planes have the same id
- **THEN** the checks report an ERROR against that id saying it is used by a roof and a roof plane

#### Scenario: Beam and truss share an id

- **WHEN** a beam and a truss have the same id
- **THEN** the checks report an ERROR against that id saying it is used by a beam and a truss

#### Scenario: Gutter and wall share an id

- **WHEN** a gutter and a wall have the same id
- **THEN** the checks report an ERROR against that id saying it is used by a wall and a gutter

#### Scenario: Downpipe and gutter share an id

- **WHEN** a downpipe and a gutter have the same id
- **THEN** the checks report an ERROR against that id saying it is used by a gutter and a downpipe

## ADDED Requirements

### Requirement: Gutters are well formed

A gutter's `start` and `end` SHALL define a plan run of more than 0 mm. It SHALL drain to its `end`,
so `endBase` SHALL NOT be above `startBase`; a level gutter is allowed. Twice its `thickness` SHALL
be less than its `width`, and its `thickness` less than its `depth`. A gutter that fails SHALL be an
ERROR against it.

#### Scenario: Zero-length gutter

- **WHEN** a gutter's `start` and `end` are the same point
- **THEN** an ERROR against the gutter says it has no plan run

#### Scenario: Gutter rising to its outlet

- **WHEN** a gutter's `endBase` is above its `startBase`
- **THEN** an ERROR against the gutter says it rises towards its outlet

#### Scenario: Level gutter

- **WHEN** a gutter's `endBase` equals its `startBase`
- **THEN** no fall ERROR is reported

#### Scenario: Wall too thick

- **WHEN** a gutter is 120 mm wide with a 60 mm wall
- **THEN** an ERROR against the gutter says its wall leaves no channel

### Requirement: Downpipes are well formed

A downpipe's `top` SHALL be above its `bottom`. Twice its `thickness` SHALL be less than its
`diameter`. A downpipe that fails SHALL be an ERROR against it.

#### Scenario: Inverted downpipe

- **WHEN** a downpipe's `top` is at or below its `bottom`
- **THEN** an ERROR against the downpipe says it has no length

#### Scenario: Wall too thick

- **WHEN** a downpipe is 68 mm across with a 34 mm wall
- **THEN** an ERROR against the downpipe says its wall leaves no bore

### Requirement: A gutter's outlet is a hole it drains through

A gutter's `outletId`, when given, SHALL name a doorway on the gutter's own storey. The gutter's
`end` SHALL lie within the doorway's span along its wall and within one gutter `width` of the
wall's body, measured from either face whatever the wall's justification, so a gutter running along
a parapet may end beside the wall. The doorway's `sillHeight` SHALL lie between the gutter's inside floor
(`endBase + thickness`) and its top (`endBase + depth`) at `end`. A gutter that fails any of these
SHALL be an ERROR against the gutter. A gutter with no `outletId` SHALL NOT be checked against any
opening.

#### Scenario: Gutter drains through its hole

- **WHEN** a gutter's `end` is at its doorway's centre in the wall and the sill is above the
  gutter's floor and below its top
- **THEN** no outlet ERROR is reported

#### Scenario: Unknown outlet

- **WHEN** a gutter's `outletId` names no opening
- **THEN** an ERROR against the gutter says its outlet does not exist

#### Scenario: Outlet is a door

- **WHEN** a gutter's `outletId` names a door that is not a doorway
- **THEN** an ERROR against the gutter says its outlet is not a hole

#### Scenario: Outlet on another storey

- **WHEN** a gutter's `outletId` names a doorway on a different storey
- **THEN** an ERROR against the gutter says its outlet is not on its storey

#### Scenario: Hole has moved

- **WHEN** a gutter's `end` is 500 mm along the wall from its doorway's nearest edge
- **THEN** an ERROR against the gutter says it does not reach its outlet

#### Scenario: Hole below the gutter

- **WHEN** the doorway's `sillHeight` is below the gutter's inside floor at `end`
- **THEN** an ERROR against the gutter says its outlet is below its floor

#### Scenario: Hole above the gutter's top

- **WHEN** the doorway's `sillHeight` is above the gutter's top at `end`
- **THEN** an ERROR against the gutter says its outlet is above its top

#### Scenario: No outlet given

- **WHEN** a gutter has no `outletId`
- **THEN** no outlet check is made

### Requirement: A downpipe stands under its hole

A downpipe's `outletId`, when given, SHALL name a doorway on any storey. In plan, the downpipe's
`at` SHALL lie within the doorway's span along its wall, clear of the wall's body and within one
`diameter` of either of its faces. A downpipe that fails SHALL be an ERROR against it. A downpipe with no `outletId` SHALL NOT be
checked against any opening.

#### Scenario: Downpipe under its hole

- **WHEN** a downpipe stands just clear of either face of its doorway's wall, in line with the hole
- **THEN** no plan ERROR is reported

#### Scenario: Unknown outlet

- **WHEN** a downpipe's `outletId` names no opening
- **THEN** an ERROR against the downpipe says its outlet does not exist

#### Scenario: Outlet is a door

- **WHEN** a downpipe's `outletId` names a door that is not a doorway
- **THEN** an ERROR against the downpipe says its outlet is not a hole

#### Scenario: Pipe beside the hole

- **WHEN** a downpipe stands 500 mm along the wall from its doorway's nearest edge
- **THEN** an ERROR against the downpipe says it is not under its outlet

#### Scenario: Pipe inside the wall

- **WHEN** a downpipe stands within the wall's thickness
- **THEN** an ERROR against the downpipe says it is not clear of its wall

#### Scenario: No outlet given

- **WHEN** a downpipe has no `outletId`
- **THEN** no outlet check is made

### Requirement: A downpipe reaches its hole

A downpipe that names an `outletId` SHALL reach the hole in elevation: the doorway's `sillHeight`
plus its storey's elevation SHALL lie between the pipe's `bottom` and `top`, each with the pipe's
own storey's elevation added. A downpipe that fails SHALL be an ERROR against it.

#### Scenario: Downpipe on a lower storey

- **WHEN** a downpipe on the ground floor names a doorway on the attic and its top reaches the sill
- **THEN** the check uses the two storeys' elevations and reports no ERROR

#### Scenario: Pipe too short

- **WHEN** a downpipe's top is below its doorway's sill
- **THEN** an ERROR against the downpipe says it does not reach its outlet
