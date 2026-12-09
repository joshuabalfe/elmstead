# Spec Delta

## MODIFIED Requirements

### Requirement: Stairs join two storeys

Each stair's `toStoreyId` SHALL name a storey above its own. A stair SHALL NOT pass over a storey
whose slab or room floor lies beneath its plan footprint: that storey is a landing the stair could
reach, so the stair must name it. Storeys sharing the containing storey's elevation or the target's
elevation are not passed over, and any storey at the next elevation above may be the target. A
missing, self-referencing or lower target SHALL be an ERROR against the stair.

#### Scenario: Unknown target storey

- **WHEN** a stair names a `toStoreyId` that is not in the model
- **THEN** the checks report an ERROR against the stair

#### Scenario: Target is the same storey

- **WHEN** a stair's `toStoreyId` is its containing storey
- **THEN** the checks report an ERROR against the stair

#### Scenario: Target is below

- **WHEN** a stair's target storey has a lower elevation than its containing storey
- **THEN** the checks report an ERROR against the stair

#### Scenario: Target skips a storey

- **WHEN** a stair on the ground storey names the second storey, and a first storey lies between
  them with floor beneath the stair's footprint
- **THEN** the checks report an ERROR against the stair

#### Scenario: Target passes over a storey whose floor is elsewhere

- **WHEN** a stair on the basement storey names the street, and a garden storey lies between them
  with its floor clear of the stair's footprint
- **THEN** the checks report no error for the target

#### Scenario: Two storeys share the next level

- **WHEN** a stair's containing storey has two storeys at the same next elevation above it, and
  the stair names either one
- **THEN** the checks report no error for the target
