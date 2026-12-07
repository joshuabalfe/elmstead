# Spec Delta

## ADDED Requirements

### Requirement: Recess helper

The model API SHALL provide a `recess()` helper that builds a recess in a wall's face: given an id,
its wall, a compass face of the wall (as `face()` takes), a position along the wall, a width, a
depth, a sill height and a height. It SHALL work out the schema's left or right from the wall's
direction, and SHALL accept `centredOn` and the wall's face positions for its position, as an
opening does.

#### Scenario: Face named in compass terms

- **WHEN** a recess is made on the north face of a wall that runs east
- **THEN** the recess's `face` is `"left"`, and on the south face it is `"right"`

#### Scenario: Diagonal wall

- **WHEN** a recess is made on a compass face of a wall that is not axis-aligned
- **THEN** the helper reports an error, as `face()` does

#### Scenario: Face the wall does not have

- **WHEN** a recess is made on the east face of a wall that runs east
- **THEN** the helper reports an error saying the wall has no east face

#### Scenario: Positioned from the model's names

- **WHEN** a recess is placed between two x positions given by `face()` of other walls
- **THEN** its `offsetAlongWall` and `width` are derived from them and follow if either wall moves
