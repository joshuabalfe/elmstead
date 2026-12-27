# Spec Delta

## ADDED Requirements

### Requirement: Surround helper

The model API SHALL provide a `surround()` helper that builds a surround on a wall's face: given an
id, its wall, a compass face of the wall (as `face()` takes), a position along the wall, a width, a
height, a proud and a band width, optionally a sill height and a name. It SHALL work out the
schema's left or right from the wall's direction, as `recess()` does, SHALL default `sillHeight` to
0, SHALL record no derived geometry, and SHALL omit `name` when it is not given.

#### Scenario: Surround around a door

- **WHEN** `surround("surround-front", front, "west", mm(150), { width: mm(1000), height: mm(2600), proud: mm(20), bandWidth: mm(200) })` is called on a front wall whose outside face is west
- **THEN** it returns a surround with those values on that wall, its `face` the schema's right and
  `sillHeight` 0

#### Scenario: Face named in compass terms

- **WHEN** a surround is made on the north face of a wall that runs east
- **THEN** the surround's `face` is `"left"`, and on the south face it is `"right"`

#### Scenario: Diagonal wall

- **WHEN** a surround is made on a compass face of a wall that is not axis-aligned
- **THEN** the helper reports an error, as `face()` does

#### Scenario: Face the wall does not have

- **WHEN** a surround is made on the east face of a wall that runs east
- **THEN** the helper reports an error saying the wall has no east face

#### Scenario: Without a name

- **WHEN** `surround` is called without a name
- **THEN** the returned surround has no `name` field
