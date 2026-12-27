# Spec Delta

## ADDED Requirements

### Requirement: Surrounds on the plan

A storey plan SHALL draw each surround after its walls and openings and before its structure. A
surround SHALL be drawn as its band's strips: the two jambs, the head, and a bottom band when
`sillHeight` is above 0. Each strip SHALL be solid when any part of it is at or below the plan cut,
and dashed when it is wholly above the cut.

#### Scenario: Door surround at the cut

- **WHEN** a surround's inner rectangle starts at the floor and its head is above the 1200 mm cut
- **THEN** its jamb strips are drawn solid in the surround colour and its head dashed

#### Scenario: Window surround above the cut

- **WHEN** a surround lies wholly above the cut
- **THEN** all its strips are drawn dashed

#### Scenario: Surround on the left face

- **WHEN** a surround's `face` is `left`
- **THEN** its strips lie to the left of the wall looking from `start` to `end`

### Requirement: Surround plan groups and extent

Each surround SHALL be one SVG group with `class` `surround` and `data-id` its id. Its outer
rectangle SHALL count towards the sheet's drawing extent when the plan's surround flag is set. The
viewer's floor overlay SHALL keep its existing extent and SHALL NOT draw surrounds.

#### Scenario: Ids on

- **WHEN** a plan with a surround is rendered with `--ids`
- **THEN** the surround's id is drawn on the plan

#### Scenario: Extent

- **WHEN** a surround's band stands beyond the storey's walls and rooms and the plan's surround flag
  is set
- **THEN** the plan's drawing extent includes it

#### Scenario: Viewer overlay extent unchanged

- **WHEN** the viewer composites its floor overlay for a storey with a surround
- **THEN** the overlay's extent is the same as without it, and the surround is not drawn

### Requirement: Surround plan colour

Surrounds SHALL be drawn in a surround colour distinct from the wall, room and paper colours the
plan-versus-3D comparison classifies, and from the structural, drainage, railing, chimney and canopy
colours, so the comparison skips them.

#### Scenario: Surround pixels are not compared

- **WHEN** the plan-versus-3D comparison classifies a pixel of the surround colour
- **THEN** it classifies as neither wall, room nor paper

#### Scenario: Surround colour is not the wall colour

- **WHEN** a surround is drawn on the plan
- **THEN** its fill and stroke are not the plan's wall colour
