# Spec Delta

## ADDED Requirements

### Requirement: Recesses are cut out of the wall's fill

A recess that spans the plan's cut height SHALL be drawn with its footprint taken out of its wall's
fill, so the wall's outline steps back at the recess on the face it is cut into, and the recess does
not appear as a gap through the wall. A recess the cut height misses (entirely above or below it)
SHALL be drawn as a dashed outline over the uncut wall. A recess SHALL NOT be drawn as an opening: it
has no leaf, swing or jamb lines. A recess SHALL have an element group carrying its id.

#### Scenario: Alcove beside a breast

- **WHEN** a 450 mm wall has a 700 mm wide, 200 mm deep recess in its inner face
- **THEN** the plan's wall outline has a notch 700 mm wide and 200 mm deep there, and the wall's fill covers the 250 mm behind it

#### Scenario: Recess above the cut

- **WHEN** a recess starts above the plan's cut height
- **THEN** the wall's fill is whole there, and a dashed outline marks the recess over it

#### Scenario: Recess does not change the wall's extent

- **WHEN** a wall has a recess
- **THEN** the plan's overall extent is the same as without it

#### Scenario: Plan agrees with 3D

- **WHEN** a storey's plan and its IFC are compared
- **THEN** a wall with a recess has the same cut footprint in both
