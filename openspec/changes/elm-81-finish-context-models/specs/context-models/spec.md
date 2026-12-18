# Spec Delta

## ADDED Requirements

### Requirement: Context does not run into the building

A context model's walls SHALL NOT overlap the referencing model's walls. Where a placed wall
footprint overlaps one of the building's wall footprints by more than 1 mm² on storeys whose height
ranges overlap, the checks SHALL report an ERROR against the reference naming the walls. Walls that
only touch SHALL NOT be reported.

#### Scenario: Neighbour against the party wall

- **WHEN** a context model's wall stands against Elmstead's party wall's outer face
- **THEN** the checks report no overlap

#### Scenario: Neighbour drawn into the party wall

- **WHEN** a context model's wall runs 100 mm into the party wall
- **THEN** the checks report an ERROR against the reference naming both walls
