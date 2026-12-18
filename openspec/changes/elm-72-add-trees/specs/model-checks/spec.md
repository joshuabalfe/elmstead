# Spec Delta

## MODIFIED Requirements

### Requirement: Unique ids across the model

Every id-bearing node SHALL have an id unique across the project, site, building, storeys, walls,
openings, slabs, rooms, stairs, stair flights, stair landings, stair winders, railings, furnishings,
roofs, roof planes, dormers, beams, trusses, gutters, downpipes, trees and components. A duplicate SHALL be an ERROR against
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

#### Scenario: Tree and slab share an id

- **WHEN** a tree and a slab have the same id
- **THEN** the checks report an ERROR against that id saying it is used by a slab and a tree

## ADDED Requirements

### Requirement: Trees are well formed

The checks SHALL report an ERROR against a tree, naming its id, whose `trunkHeight` is not less
than its `height`, so the canopy has no height, or whose `trunkDiameter` is greater than its
`canopyDiameter`. Lengths that are not positive SHALL be rejected by the schema, not the checks.
The checks SHALL NOT test that a tree stands clear of walls, slabs or other trees.

#### Scenario: Valid tree

- **WHEN** a tree has a 300 mm trunk, a 2000 mm stem, a 7000 mm height and a 5000 mm canopy
- **THEN** the checks report nothing against it

#### Scenario: Stem as tall as the tree

- **WHEN** a tree's `trunkHeight` equals its `height`
- **THEN** the checks report an ERROR against the tree saying the canopy has no height

#### Scenario: Trunk wider than the canopy

- **WHEN** a tree's `trunkDiameter` is 600 and its `canopyDiameter` is 400
- **THEN** the checks report an ERROR against the tree

#### Scenario: Tree beside a wall

- **WHEN** a tree's canopy overlaps a wall
- **THEN** the checks report nothing, because the canopy is overhead
