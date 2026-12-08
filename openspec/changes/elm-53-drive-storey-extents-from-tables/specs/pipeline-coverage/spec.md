## ADDED Requirements

### Requirement: A stage's measures are its table

Where a stage's work is a measure of each storey collection's elements (the expected volumes, a
storey's top, the ground's plan extent, the viewer's framing and its roof parts), the entries of its
collection table SHALL be the functions the stage runs, so that an entry and what the stage does
cannot disagree.

#### Scenario: A measure is the code

- **WHEN** a storey has elements of only one collection whose extent entry gives a footprint
- **THEN** the ground's plan extent and the viewer's framing extent are the bounds of that footprint

### Requirement: The ground and the camera measure alike

The ground's plan extent, a storey's top and the viewer's camera framing SHALL take each
collection's plan footprint, top and underside from one shared table. The viewer MAY apply its own
rule on top of it (a storey's roofs count only while they are drawn), and SHALL NOT measure a
collection differently from the ground otherwise.

#### Scenario: Ground and camera agree

- **WHEN** every storey and its roofs are shown
- **THEN** the camera's plan extent equals the building's plan extent that sizes the ground, for
  every model in the repository and for the one-of-every-kind fixture

#### Scenario: A beam at the edge

- **WHEN** a beam 200 mm wide runs along a building's outermost edge
- **THEN** the ground's plan extent includes the beam's full width, as the camera's does
