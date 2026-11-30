# Spec Delta

## MODIFIED Requirements

### Requirement: Unique ids across the model

Every id-bearing node SHALL have an id unique across the project, site, building, storeys, walls,
openings, slabs, rooms, stairs, stair flights, stair landings, stair winders, railings, roofs, roof
planes and components. A duplicate SHALL be an ERROR against that id whose message names both kinds involved.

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

#### Scenario: Roof plane and slab share an id

- **WHEN** a roof plane and a slab have the same id
- **THEN** the checks report an ERROR against that id saying it is used by a slab and a roof plane

#### Scenario: Roof and its plane share an id

- **WHEN** a roof and one of its planes have the same id
- **THEN** the checks report an ERROR against that id saying it is used by a roof and a roof plane

### Requirement: Outlines are simple polygons

Every room, slab, stair landing and roof plane outline SHALL have at least three distinct points,
SHALL NOT repeat any point, SHALL NOT repeat the first point at the end, SHALL have non-zero area
and SHALL NOT self-intersect. Edges SHALL NOT cross, touch a non-adjacent edge or overlap
collinearly, and adjacent edges SHALL NOT double back over each other. A violation SHALL be an
ERROR against the outline's element.

#### Scenario: Self-intersecting room

- **WHEN** a room outline crosses itself
- **THEN** the checks report an ERROR against the room

#### Scenario: Repeated point

- **WHEN** a slab outline repeats a point, including at a non-adjacent position
- **THEN** the checks report an ERROR against the slab

#### Scenario: Vertex on a non-adjacent edge

- **WHEN** an outline has a vertex lying on an edge it is not adjacent to
- **THEN** the checks report an ERROR against the element

#### Scenario: Collinear overlapping edges

- **WHEN** two non-adjacent edges of an outline overlap along the same line
- **THEN** the checks report an ERROR against the element

#### Scenario: Adjacent edges double back

- **WHEN** an outline returns along an edge it has just traversed
- **THEN** the checks report an ERROR against the element

#### Scenario: Self-intersecting landing

- **WHEN** a stair landing outline crosses itself
- **THEN** the checks report an ERROR against the landing

#### Scenario: Repeated point in a landing

- **WHEN** a stair landing outline repeats a point
- **THEN** the checks report an ERROR against the landing

#### Scenario: Self-intersecting roof plane

- **WHEN** a roof plane outline crosses itself
- **THEN** the checks report an ERROR against the roof plane

## ADDED Requirements

### Requirement: Roof eaves have a direction

A roof plane whose eaves `start` and `end` are the same point SHALL be an ERROR against the plane,
because the line gives no direction for the slope.

#### Scenario: Zero-length eaves

- **WHEN** a roof plane's eaves start and end at (0, 0)
- **THEN** the checks report an ERROR against the plane saying its eaves line has no length

### Requirement: Roof planes meet at shared edges

Within one roof, when two planes' outlines share an edge (the same two endpoints, in either order),
their undersides SHALL be within 1 mm of each other at both endpoints. A mismatch SHALL be an ERROR
against the later plane, naming the other plane and the height difference. Planes of different
roofs, and edges that only partly overlap, SHALL NOT be compared.

#### Scenario: Gable ridge meets

- **WHEN** a roof's front and rear planes share the ridge edge and both reach 3200 mm there
- **THEN** the checks report nothing for the ridge

#### Scenario: Mistyped pitch at the ridge

- **WHEN** a roof's rear plane reaches 3100 mm at the ridge edge it shares with a front plane that
  reaches 3200 mm
- **THEN** the checks report an ERROR against the rear plane naming the front plane and a 100 mm
  difference

#### Scenario: Planes of different roofs

- **WHEN** two planes in different roofs share an edge at different heights
- **THEN** the checks do not compare them
