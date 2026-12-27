# Spec Delta

## ADDED Requirements

### Requirement: Canopy helper

The model API SHALL provide a `canopy()` helper that builds a canopy on a wall's face: given an id,
its wall, a compass face of the wall (as `face()` takes), a position along the wall, a width, an
underside height, a projection and a depth, optionally a name and corbels. It SHALL work out the
schema's left or right from the wall's direction, as `recess()` does, SHALL record no derived
geometry, and SHALL omit `name` and `corbels` when they are not given.

#### Scenario: Canopy over a door

- **WHEN** `canopy("canopy-front", front, "west", mm(0), { width: mm(1500), bottom: mm(2650), projection: mm(250), depth: mm(200) })` is called on a front wall whose outside face is west
- **THEN** it returns a canopy with those values on that wall, its `face` the schema's right

#### Scenario: Face named in compass terms

- **WHEN** a canopy is made on the north face of a wall that runs east
- **THEN** the canopy's `face` is `"left"`, and on the south face it is `"right"`

#### Scenario: Diagonal wall

- **WHEN** a canopy is made on a compass face of a wall that is not axis-aligned
- **THEN** the helper reports an error, as `face()` does

#### Scenario: Face the wall does not have

- **WHEN** a canopy is made on the east face of a wall that runs east
- **THEN** the helper reports an error saying the wall has no east face

#### Scenario: Canopy with corbels

- **WHEN** `canopy` is called with `corbels: { width: mm(120), drop: mm(450), projection: mm(200), inset: mm(40) }`
- **THEN** the returned canopy carries them, and no `corbels` field when they are left out

#### Scenario: Without a name

- **WHEN** `canopy` is called without a name
- **THEN** the returned canopy has no `name` field
