# Spec Delta

## ADDED Requirements

### Requirement: Recesses are cut out of the wall's fill

A wall with recesses SHALL be drawn with the recess footprints taken out of its cut-through fill, so
the wall's outline steps back at each recess on the face it is cut into, and the recess does not
appear as a gap in the wall or as a separate shape. A recess SHALL NOT be drawn as an opening: it has
no leaf, swing or jamb lines. A recess SHALL have an element group carrying its id, so the plan and
the viewer agree on what is selectable.

#### Scenario: Alcove beside a breast

- **WHEN** a 450 mm wall has a 700 mm wide, 200 mm deep recess in its inner face
- **THEN** the plan's wall outline has a notch 700 mm wide and 200 mm deep there, and the wall's fill covers the 250 mm behind it

#### Scenario: Recess does not change the wall's extent

- **WHEN** a wall has a recess
- **THEN** the plan's overall extent is the same as without it

#### Scenario: Plan agrees with 3D

- **WHEN** a storey's plan and its IFC are compared
- **THEN** a wall with a recess has the same cut footprint in both
