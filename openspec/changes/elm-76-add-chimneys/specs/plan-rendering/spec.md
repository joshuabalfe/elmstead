# Spec Delta

## ADDED Requirements

### Requirement: Chimneys on the plan

A storey plan SHALL draw each chimney after its walls and openings and before its furnishings. A
chimney SHALL be drawn as its plan footprint: the run by its `thickness`, on the side its
`justification` names. It SHALL be solid when any part of it is at or below the plan cut, and
dashed when it is wholly above the cut.

#### Scenario: Chimney below the cut

- **WHEN** a chimney starts below the 1200 mm plan cut and ends above it
- **THEN** its plan footprint is drawn solid in the chimney colour

#### Scenario: Chimney above the cut

- **WHEN** a chimney lies wholly above the cut
- **THEN** its plan footprint is drawn dashed

#### Scenario: Justified chimney

- **WHEN** a chimney's `justification` is `right`
- **THEN** its footprint lies to the right of the run looking from `start` to `end`

### Requirement: Chimney plan groups and extent

Each chimney SHALL be one SVG group with `class` `chimney` and `data-id` its id. Its plan footprint
SHALL count towards the sheet's drawing extent. The viewer's floor overlay SHALL keep its existing
extent and SHALL NOT draw chimneys.

#### Scenario: Ids on

- **WHEN** a plan with a chimney is rendered with `--ids`
- **THEN** the chimney's id is drawn on the plan

#### Scenario: Extent

- **WHEN** a chimney stands outside the storey's walls and rooms
- **THEN** the plan's drawing extent includes it

#### Scenario: Viewer overlay extent unchanged

- **WHEN** the viewer composites its floor overlay for a storey with a chimney
- **THEN** the overlay's extent is the same as without it

### Requirement: Chimney plan colour

Chimneys SHALL be drawn in a chimney colour distinct from the wall, room and paper colours the
plan-versus-3D comparison classifies, and from the structural, drainage and railing colours, so the
comparison skips them.

#### Scenario: Chimney pixels are not compared

- **WHEN** the plan-versus-3D comparison classifies a pixel of the chimney colour
- **THEN** it classifies as neither wall, room nor paper

#### Scenario: Chimney colour is not the wall colour

- **WHEN** a chimney is drawn on the plan
- **THEN** its fill and stroke are not the plan's wall colour
