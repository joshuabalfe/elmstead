# Spec Delta

## ADDED Requirements

### Requirement: Recesses belong to a wall on their storey

A recess's `wallId` SHALL name a wall on the same storey. A recess whose wall is missing, or on
another storey, SHALL be an ERROR against the recess.

#### Scenario: Unknown wall

- **WHEN** a recess's `wallId` names no wall
- **THEN** check reports an ERROR against the recess saying its wall is not on the storey

#### Scenario: Wall on another storey

- **WHEN** a recess on the ground floor names a first-floor wall
- **THEN** check reports an ERROR against the recess

### Requirement: Recesses fit their wall

A recess SHALL lie within its wall's length (`offsetAlongWall` plus `width` at most the wall's length)
and below the wall's top edge over its whole width (`sillHeight` plus `height` at most the lowest
top edge there). Its `depth` SHALL be less than the wall's thickness: a recess that goes through is
an opening.

#### Scenario: Recess past the end of the wall

- **WHEN** a recess on a 4000 mm wall starts at 3500 mm and is 700 mm wide
- **THEN** check reports an ERROR against the recess saying it runs past the end of its wall

#### Scenario: Recess above a pitched wall's top edge

- **WHEN** a recess on a gable wall is taller than the wall's top edge at its lower end
- **THEN** check reports an ERROR against the recess saying it rises above the wall

#### Scenario: Recess as deep as the wall

- **WHEN** a recess is 250 mm deep in a 250 mm wall
- **THEN** check reports an ERROR against the recess saying it is as deep as its wall, and that a hole through a wall is an opening

#### Scenario: Recess that fits

- **WHEN** a recess 700 mm wide, 200 mm deep and 2400 mm high stands on the floor of a 450 mm wall 4000 mm long and 2400 mm high
- **THEN** check reports no problem with it

### Requirement: Recesses on one wall do not overlap

Two recesses on the same face of a wall SHALL NOT overlap along the wall where their heights also
overlap. Recesses on opposite faces MAY overlap. A recess SHALL NOT overlap an opening on its wall.

#### Scenario: Overlapping recesses on one face

- **WHEN** two recesses on the left face of a wall cover the same 300 mm along the wall at the same height
- **THEN** check reports an ERROR against the later recess naming the other

#### Scenario: Recesses on opposite faces

- **WHEN** a recess on the left face and one on the right face cover the same stretch of one wall
- **THEN** check reports no overlap

#### Scenario: Recess over a window

- **WHEN** a recess and a window on the same wall overlap along the wall and in height
- **THEN** check reports an ERROR against the recess naming the window

#### Scenario: Recess beside a window

- **WHEN** a recess and a window on the same wall touch at one edge and do not overlap
- **THEN** check reports no overlap
