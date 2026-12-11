# Spec Delta

## MODIFIED Requirements

### Requirement: Unique ids across the model

Every id-bearing node SHALL have an id unique across the project, site, building, storeys, walls,
openings, slabs, rooms, stairs, stair flights, stair landings, stair winders, railings, furnishings,
roofs, roof planes, dormers, beams, trusses, gutters, downpipes, components, context buildings,
context masses, context roofs, context roof planes and context dormers. A duplicate SHALL be an ERROR against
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

#### Scenario: Context mass and wall share an id

- **WHEN** a context mass and a wall have the same id
- **THEN** the checks report an ERROR against that id saying it is used by a wall and a context mass
