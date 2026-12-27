# Spec Delta

## MODIFIED Requirements

### Requirement: Openings fit their wall

An opening SHALL fit wholly within its wall: the offset plus its width SHALL NOT exceed the wall
length, and its sill height plus its height SHALL NOT exceed the wall's top over the opening's whole
width — the flat `height`, or for a pitched wall the lowest point of its `profile` top edge across
that width. A window with a reveal SHALL also fit at its splayed face, where it is wider at both jambs.
An arched window SHALL fit by its arc rather than its bounding box: the arc's height at each point
across the width SHALL NOT exceed the wall's top there, so an apex under a gable peak is not rejected
because the box's corners would be above the rake.

#### Scenario: Opening past the wall end

- **WHEN** an opening's `offsetAlongWall` plus `width` is greater than the wall length
- **THEN** the checks report an ERROR against the opening

#### Scenario: Opening above the wall top

- **WHEN** an opening's `sillHeight` plus `height` is greater than the wall height
- **THEN** the checks report an ERROR against the opening

#### Scenario: Reveal past the wall start

- **WHEN** a window with a 45° reveal in a 400 mm wall has an `offsetAlongWall` of 100
- **THEN** the checks report an ERROR against the window that it is 100 mm past the wall start

#### Scenario: Opening above a pitched top near the eaves

- **WHEN** a window's sill height plus height exceeds the lowest point of a pitched wall's top edge across the window's width
- **THEN** the checks report an ERROR against the window

#### Scenario: Opening fits under a pitched top

- **WHEN** a window's sill height plus height is at or below the lowest point of a pitched wall's top edge across the window's whole width
- **THEN** the checks report no ERROR for that window

#### Scenario: Arched window fits under a gable peak

- **WHEN** an arched window's apex is above a pitched wall's top edge at the window's edges, but its arc lies at or below the wall's top across the whole width
- **THEN** the checks report no ERROR for that window

#### Scenario: Arched window above the wall top

- **WHEN** an arched window's arc rises above the wall's top at some point across its width
- **THEN** the checks report an ERROR against the window

## ADDED Requirements

### Requirement: Arched heads leave room for glass

An arched window's head SHALL leave room for glass: every pane of the top row, clipped to the arc,
SHALL have positive area above the head frame and the top glazing bar. A rise too small to clear the
head frame SHALL be rejected.

#### Scenario: The head leaves glass

- **WHEN** every top-row pane of an arched window has positive area under the arc
- **THEN** the glass check passes for the window

#### Scenario: A top-row pane is clipped away

- **WHEN** an arched window's rise is so small that an outer top-row pane clips to zero area under the arc
- **THEN** the check reports an error naming the window

#### Scenario: The head is too shallow for its frame

- **WHEN** an arched window's rise does not clear the head frame
- **THEN** the check reports an error naming the window

### Requirement: Arched heads clear the plan cut

An arched window's springing line SHALL sit at or above the plan cut height above its storey floor, so
the plan section falls in the rectangular body and the plan symbol is unchanged.

#### Scenario: Springing above the cut

- **WHEN** an arched window's `sillHeight + height - rise` is at or above the plan cut height above its storey floor
- **THEN** the check passes and the plan draws the window's rectangular section

#### Scenario: Springing below the cut

- **WHEN** an arched window's springing line is below the plan cut height above its storey floor
- **THEN** the check reports an error naming the window, because the plan section would fall in the curved head
