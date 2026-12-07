# Spec Delta

## ADDED Requirements

### Requirement: Drainage on the plan

A storey plan SHALL draw each gutter and downpipe after its walls and openings and before its
furnishings. A gutter SHALL be drawn as its plan footprint, a band as wide as its `width` along its
run. A downpipe SHALL be drawn as a circle of its outside `diameter` at its plan point. Each SHALL be
solid when any part of it is at or below the plan cut, and dashed when it is wholly above the cut. A
downpipe SHALL be drawn on its own storey's plan only, even when it reaches other storeys.

#### Scenario: Gutter below the cut

- **WHEN** a gutter in a 700 mm parapet lies wholly below the 1200 mm cut
- **THEN** its plan footprint is drawn solid in the drainage colour

#### Scenario: Gutter above the cut

- **WHEN** a gutter lies wholly above the cut
- **THEN** its plan footprint is drawn dashed

#### Scenario: Downpipe crossing the cut

- **WHEN** a downpipe's top is above the cut and its bottom below it
- **THEN** its circle is drawn solid in the drainage colour

#### Scenario: Downpipe on another storey's plan

- **WHEN** a downpipe on the ground floor reaches the attic's level
- **THEN** it is drawn on the ground-floor plan and not on the attic plan

### Requirement: Drainage plan groups and extent

Each gutter and downpipe SHALL be one SVG group with `class` `gutter` or `downpipe` and `data-id` its
id. Its plan footprint SHALL count towards the sheet's drawing extent, including a gutter's width and
a downpipe's diameter. The viewer's floor overlay SHALL keep its existing extent and SHALL NOT draw
gutters or downpipes.

#### Scenario: Ids on

- **WHEN** a plan with a gutter and a downpipe is rendered with `--ids`
- **THEN** each one's id is drawn on the plan

#### Scenario: Extent

- **WHEN** a downpipe stands outside the storey's walls and rooms
- **THEN** the plan's drawing extent includes it

#### Scenario: Viewer overlay extent unchanged

- **WHEN** the viewer composites its floor overlay for a storey with a gutter and a downpipe
- **THEN** the overlay's extent is the same as without them

### Requirement: Drainage plan colour

Gutters and downpipes SHALL be drawn in a drainage colour distinct from the wall, room and paper
colours the plan-versus-3D comparison classifies, and from the structural colour, so the comparison
skips them.

#### Scenario: Drainage pixels are not compared

- **WHEN** the plan-versus-3D comparison classifies a pixel of the drainage colour
- **THEN** it classifies as neither wall, room nor paper

#### Scenario: Drainage colour is not the wall colour

- **WHEN** a gutter is drawn on the plan
- **THEN** its stroke is not the plan's wall colour
