# Spec Delta

## ADDED Requirements

### Requirement: Structural members on the plan

A storey plan SHALL draw each beam and truss after its walls and openings and before its
furnishings. A member's whole plan footprint SHALL be solid when any part of it is at or below the
plan cut, and dashed when it is wholly above the cut. A truss SHALL draw its two top chords and its
collar as three members.

#### Scenario: Beam cut by the plan

- **WHEN** a beam's section crosses the 1200 mm cut
- **THEN** its plan footprint is drawn solid in the structural colour

#### Scenario: Beam above the cut

- **WHEN** a beam lies wholly above the cut
- **THEN** its plan footprint is drawn dashed as overhead framing

#### Scenario: Truss members

- **WHEN** a storey has a truss
- **THEN** the plan draws its two top chords and its collar, each solid or dashed by the cut rule

### Requirement: Structural plan groups and extent

Each beam and truss SHALL be one SVG group with `class` `beam` or `truss` and `data-id` its id. Its
plan footprint, including each member's width, SHALL count towards the sheet's drawing extent. The
viewer's floor overlay SHALL keep its existing extent and SHALL NOT draw structural members.

#### Scenario: Ids on

- **WHEN** a plan with beams and trusses is rendered with `--ids`
- **THEN** each beam's and truss's id is drawn on the plan

#### Scenario: Extent

- **WHEN** a beam or truss, including its width, reaches beyond the storey's walls and rooms
- **THEN** the plan's drawing extent includes it

#### Scenario: Viewer overlay extent unchanged

- **WHEN** the viewer composites its floor overlay for a storey with beams and trusses
- **THEN** the overlay's extent is the same as without them

### Requirement: Structural plan colour

Beams and trusses SHALL be drawn in a structural colour distinct from the wall, room and paper
colours the plan-versus-3D comparison classifies, so the comparison skips them.

#### Scenario: Structural pixels are not compared

- **WHEN** the plan-versus-3D comparison classifies a pixel of the structural colour
- **THEN** it classifies as neither wall, room nor paper

#### Scenario: Structural colour is not the wall colour

- **WHEN** a beam is drawn on the plan
- **THEN** its stroke is not the plan's wall colour
