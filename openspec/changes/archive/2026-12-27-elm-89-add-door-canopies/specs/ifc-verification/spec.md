# Spec Delta

## ADDED Requirements

### Requirement: Canopy volume

The round-trip SHALL expect a canopy's mesh volume to be the sum of its parts, using the shared
canopy geometry: the board's run × (its `projection` + the 20 mm embed) × its `depth`, plus twice
the console profile's area × its `width` when it carries corbels. It SHALL compare the canopy as
one element.

#### Scenario: Canopy volume

- **WHEN** a canopy 1500 mm wide, projecting 250 mm and 200 mm deep, with no corbels, is
  round-tripped
- **THEN** the round-trip expects 1500 × 270 × 200 mm³

#### Scenario: Canopy with corbels

- **WHEN** a canopy with corbels is round-tripped
- **THEN** the expected volume is the board plus the two console prisms

#### Scenario: Wrong projection

- **WHEN** the writer makes a canopy project 50 mm less than the model says
- **THEN** the canopy's mesh volume is smaller and the round-trip reports it

#### Scenario: Wrong depth

- **WHEN** the writer makes a canopy's board 50 mm shallower than the model says
- **THEN** the canopy's mesh volume is smaller and the round-trip reports it
