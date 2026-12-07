# Spec Delta

## ADDED Requirements

### Requirement: Round-trip body coverage

The round-trip SHALL check every model element whose kind has a body, whether or not the expected
volumes list it. An element of such a kind with no geometry under its id in the IFC SHALL be an
ERROR "round-trip: the writer wrote no geometry for this <kind>" against its id. An element the
expected volumes already report as missing SHALL NOT be reported twice.

#### Scenario: A kind the writer and the expected volumes both miss

- **WHEN** a model has a furnishing, and the IFC has no geometry tagged with its id and the expected volumes leave it out
- **THEN** the round-trip reports an ERROR against the furnishing "round-trip: the writer wrote no geometry for this furnishing"

#### Scenario: A missing expected element is reported once

- **WHEN** a wall the expected volumes list has no geometry in the IFC
- **THEN** the round-trip reports one ERROR against the wall, "round-trip: web-ifc produced no geometry for this wall …"

### Requirement: Every node kind has an IFC treatment

Every node kind SHALL be classed as having a body, being a container whose parts carry the bodies,
being an aggregate whose parts carry its id, or having none. A doorway SHALL have none. Only kinds
with a body or an aggregate SHALL be checked for geometry.

#### Scenario: Containers and bodiless kinds are not reported

- **WHEN** a model with a stair, a roof, a room, a recess, a doorway and components is round-tripped and its IFC is complete
- **THEN** the round-trip reports no coverage issue for the stair, the roof, the room, the recess, the doorway or the components
