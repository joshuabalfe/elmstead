# Spec Delta

## MODIFIED Requirements

### Requirement: Winder symbols

A winder SHALL be a group with class `stair-winder` and its model id inside its stair's group. It
SHALL draw its outline, a tread line along each interior fan line and an arrow along its walking
line, from the middle of its entry edge to the start of the flight after it, or to the middle of its
exit edge when it is the last segment. It SHALL be drawn in the stair layer, in full rather than cut.

#### Scenario: Winding stair symbols

- **WHEN** a stair has a winder of 3 risers and one flight
- **THEN** the plan has one `stair-winder` group with two fan tread lines, one `stair-flight` group and two walking-direction arrows

#### Scenario: Closing winder arrow

- **WHEN** a stair has one flight followed by a winder of 3 risers
- **THEN** the winder's arrow runs from the middle of its entry edge to the middle of its exit edge and ends there

#### Scenario: Winder ids with the flag

- **WHEN** render runs with `--ids` on a model with a winder
- **THEN** the winder's id is drawn on the plan with the stair and flight ids

#### Scenario: Winder outside the room outlines

- **WHEN** a winder lies outside every room or slab outline
- **THEN** the plan's drawing extent still includes it
