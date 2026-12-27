# Spec Delta

## ADDED Requirements

### Requirement: Canopies on the plan

A storey plan SHALL draw each canopy after its drainage and before its furnishings. A canopy SHALL
be drawn as its plan footprint: the board's run along the wall by its `projection` plus the 20 mm
embed, standing out
from its `face`. It SHALL be solid when any part of it is at or below the plan cut, and dashed when
it is wholly above the cut.

#### Scenario: Canopy above the cut

- **WHEN** a canopy's underside is above the 1200 mm plan cut
- **THEN** its plan footprint is drawn dashed in the canopy colour

#### Scenario: Canopy below the cut

- **WHEN** a canopy's board reaches below the cut
- **THEN** its plan footprint is drawn solid in the canopy colour

#### Scenario: Canopy on the left face

- **WHEN** a canopy's `face` is `left`
- **THEN** its footprint lies to the left of the wall looking from `start` to `end`

### Requirement: Canopy plan groups and extent

Each canopy SHALL be one SVG group with `class` `canopy` and `data-id` its id. Its plan footprint
SHALL count towards the sheet's drawing extent when the plan's canopy flag is set. The viewer's
floor overlay SHALL keep its existing extent and SHALL NOT draw canopies.

#### Scenario: Ids on

- **WHEN** a plan with a canopy is rendered with `--ids`
- **THEN** the canopy's id is drawn on the plan

#### Scenario: Extent

- **WHEN** a canopy projects beyond the storey's walls and rooms and the plan's canopy flag is set
- **THEN** the plan's drawing extent includes it

#### Scenario: Viewer overlay extent unchanged

- **WHEN** the viewer composites its floor overlay for a storey with a canopy
- **THEN** the overlay's extent is the same as without it, and the canopy is not drawn

### Requirement: Canopy plan colour

Canopies SHALL be drawn in a canopy colour distinct from the wall, room and paper colours the
plan-versus-3D comparison classifies, and from the structural, drainage, railing and chimney
colours, so the comparison skips them.

#### Scenario: Canopy pixels are not compared

- **WHEN** the plan-versus-3D comparison classifies a pixel of the canopy colour
- **THEN** it classifies as neither wall, room nor paper

#### Scenario: Canopy colour is not the wall colour

- **WHEN** a canopy is drawn on the plan
- **THEN** its fill and stroke are not the plan's wall colour
