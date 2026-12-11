# Spec Delta

## MODIFIED Requirements

### Requirement: Every node kind has an IFC treatment

Every node kind SHALL be classed as having a body, being a container whose parts carry the bodies,
being an aggregate whose parts carry its id, or having none. A doorway SHALL have none. A context building SHALL be a container, a context roof SHALL have none,
and a context mass, roof plane and dormer SHALL each have a body. Only kinds
with a body or an aggregate SHALL be checked for geometry.

#### Scenario: Containers and bodiless kinds are not reported

- **WHEN** a model with a stair, a roof, a room, a recess, a doorway and components is round-tripped and its IFC is complete
- **THEN** the round-trip reports no coverage issue for the stair, the roof, the room, the recess, the doorway or the components

#### Scenario: Context bodies are checked

- **WHEN** a model with a context building is round-tripped and the writer wrote no geometry for a
  context mass
- **THEN** the round-trip reports an ERROR against the mass "round-trip: the writer wrote no
  geometry for this context mass"

## ADDED Requirements

### Requirement: Context volumes

The expected volumes SHALL give each context mass, roof plane and dormer its volume from the same
geometry the writer uses, and the round-trip SHALL compare them with web-ifc's as it does for the
building's elements.

#### Scenario: A mass's volume

- **WHEN** a context mass is a 5 m × 8 m footprint from 0 to 6000
- **THEN** its expected volume is 240 m³ and the round-trip passes on it
