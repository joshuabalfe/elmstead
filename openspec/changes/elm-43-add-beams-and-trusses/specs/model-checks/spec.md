# Spec Delta

## MODIFIED Requirements

### Requirement: Unique ids across the model

Every id-bearing node SHALL have an id unique across the project, site, building, storeys, walls,
openings, slabs, rooms, stairs, stair flights, stair landings, stair winders, railings, furnishings,
roofs, roof planes, dormers, beams, trusses and components. A duplicate SHALL be an ERROR against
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

## ADDED Requirements

### Requirement: Beams have a plan run

A beam's `start` and `end` SHALL define a plan run of more than 0 mm. A zero-length plan run SHALL
be an ERROR against the beam, because the section's orientation would be undefined.

#### Scenario: Zero-length beam

- **WHEN** a beam's `start` and `end` are the same point
- **THEN** an ERROR against the beam says it has no plan run

#### Scenario: Short beam

- **WHEN** a beam runs 1 mm in plan
- **THEN** no plan-run ERROR is reported

### Requirement: Trusses are well formed

A truss's `start` and `end` SHALL be distinct. Its `apex` SHALL lie on the segment from `start` to
`end` in plan, within 1 mm, and strictly between them. Its `apexTop` SHALL be above `baseTop`, and
`collarTop` SHALL be above `baseTop + depth` and below `apexTop`. A truss that fails SHALL be an
ERROR against it.

#### Scenario: Zero-span truss

- **WHEN** a truss's `start` and `end` are the same point
- **THEN** an ERROR against the truss says it has no span

#### Scenario: Apex off the line

- **WHEN** a truss's apex is 20 mm to one side of the line from its feet
- **THEN** an ERROR against the truss says its apex is not on the start–end line

#### Scenario: Apex outside the feet

- **WHEN** a truss's apex lies beyond its end foot
- **THEN** an ERROR against the truss says its apex is not between its feet

#### Scenario: Collar above the apex

- **WHEN** a truss's `collarTop` is 50 mm above `apexTop`
- **THEN** an ERROR against the truss says its collar is above the apex

#### Scenario: Collar at the apex

- **WHEN** a truss's `collarTop` equals its `apexTop`
- **THEN** an ERROR against the truss says the collar leaves no room between the chords

#### Scenario: Collar below the feet

- **WHEN** a truss's `collarTop` minus `depth` is at or below `baseTop`
- **THEN** an ERROR against the truss says its collar is at or below its feet

#### Scenario: Collar between the feet and apex

- **WHEN** a truss has `baseTop` 0, `depth` 150, `collarTop` 2400 and `apexTop` 2500
- **THEN** no collar-height ERROR is reported

#### Scenario: Flat truss

- **WHEN** a truss's `apexTop` equals its `baseTop`
- **THEN** an ERROR against the truss says its apex is not above its feet
