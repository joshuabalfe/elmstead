# Spec Delta

## ADDED Requirements

### Requirement: A canopy fits its wall

A canopy's `wallId` SHALL name a wall on its own storey. Its run SHALL fit the wall's end:
`offsetAlongWall + width` at most the wall's length; the board MAY overrun the wall's start onto an
adjoining coplanar face (a negative `offsetAlongWall`), as a surround's band may. Its `face` SHALL be an outside face: no room
beside it over its run, sampled at the run's ends and middle. Its silhouette on that face — the board's band from `bottom` up by `depth`,
and each corbel's rectangle from `bottom − drop` up to `bottom` — SHALL clear every opening and
recess on that face, on its own storey and on every storey whose wall lies on the same plan line
and face (the facade continues across storeys, and a hood may hang below its own floor). Its board
top (`bottom + depth`) SHALL be below the wall's top edge over its
run (the pitched profile's top edge where the wall has one). A canopy that fails any of these SHALL
be an ERROR against it.

#### Scenario: Canopy on another storey's wall

- **WHEN** a canopy's `wallId` names a wall on another storey
- **THEN** an ERROR against the canopy says its wall is not on its storey

#### Scenario: Canopy past the wall's end

- **WHEN** a canopy's `offsetAlongWall + width` exceeds its wall's length
- **THEN** an ERROR against the canopy says it does not fit the wall

#### Scenario: Board overrunning the wall's start

- **WHEN** a canopy's `offsetAlongWall` is negative and its silhouette clashes with nothing
- **THEN** no fit ERROR is reported for it

#### Scenario: Canopy on an internal face

- **WHEN** a room lies beside a canopy's face over its run
- **THEN** an ERROR against the canopy says its face is not an outside face

#### Scenario: Room beside part of the run

- **WHEN** a room lies beside only part of a canopy's run, on its face
- **THEN** an ERROR against the canopy says its face is not an outside face

#### Scenario: Canopy over an opening's head

- **WHEN** a canopy's board band overlaps an opening on its face
- **THEN** an ERROR against the canopy says it overlaps the opening

#### Scenario: Corbel over glass

- **WHEN** a corbel's rectangle overlaps an opening on its face
- **THEN** an ERROR against the canopy says a corbel overlaps the opening

#### Scenario: Corbel over a lower storey's glass

- **WHEN** a canopy hangs below its storey's floor and a corbel's rectangle overlaps an opening on
  a collinear wall of a lower storey, on the same face
- **THEN** an ERROR against the canopy says a corbel overlaps the opening

#### Scenario: Canopy above the wall top

- **WHEN** a canopy's `bottom + depth` is at or above its wall's top edge over its run
- **THEN** an ERROR against the canopy says it does not stay below the wall top

#### Scenario: Canopy above a door head

- **WHEN** a canopy's underside is above the head of every opening and recess it spans on its face
- **THEN** no fit ERROR is reported for it

### Requirement: Canopies are well formed

A canopy's corbels SHALL fit under its board: `2 × inset + 2 × width` at most the canopy's `width`
(the two consoles SHALL NOT overlap each other), and their `projection` at most the board's. A
canopy that fails either SHALL be an ERROR against it.

#### Scenario: Corbels wider than the board

- **WHEN** a canopy's `2 × corbels.inset + 2 × corbels.width` exceeds its `width`
- **THEN** an ERROR against the canopy says the corbels do not fit

#### Scenario: Corbels projecting past the board

- **WHEN** a canopy's `corbels.projection` exceeds its `projection`
- **THEN** an ERROR against the canopy says the corbels project past the board

#### Scenario: Flush corbels

- **WHEN** a canopy's `corbels.projection` equals its `projection` and `inset` is 0
- **THEN** no well-formedness ERROR is reported for it
