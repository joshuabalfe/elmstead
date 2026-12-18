# Spec Delta

## ADDED Requirements

### Requirement: Context models on the plan

A storey's plan SHALL draw, for each context model, the footprints of the walls and slabs the plan's cut
height passes through, placed by its reference, as a grey fill with a lighter outline, beneath the
building's walls and over its floor fills, in a group whose `data-id` is the reference's id. Each context
model SHALL be labelled once with its name. Nothing the cut misses SHALL be drawn.

#### Scenario: Neighbour cut on the ground floor

- **WHEN** a context model has walls the ground floor's cut passes through
- **THEN** the ground-floor plan draws their footprints grey, labelled with its name

#### Scenario: Neighbour's basement

- **WHEN** a context model's basement lies wholly below the cut
- **THEN** the plan draws no basement walls, only the walls the cut passes through

### Requirement: Context band on the plan sheet

Context SHALL NOT change a plan's drawing extent, its overall dimensions or its scale. Where a drawn
context footprint lies beyond the drawing extent, the plan sheet SHALL grow on that side by at most a
context band of 2000 mm, and each footprint SHALL be clipped to the extent plus the band, with a break
line where the clip cuts it. A storey whose cut draws no context SHALL keep the sheet it has without
context.

#### Scenario: A long terrace

- **WHEN** a context model's wall runs 20 m beyond the building
- **THEN** the sheet is 2000 mm wider on that side only, the wall is drawn up to the band's edge with a
  break line there, and the overall dimensions are the building's

### Requirement: Context stays off the viewer's overlay

`renderFloor`, `renderWallTops` and `renderPlanAnnotations` SHALL NOT draw context, and the
plan-versus-3D comparison SHALL compare plans drawn without context against top views with the
**Context** switch off.

#### Scenario: Comparison unchanged

- **WHEN** the plan-versus-3D comparison runs on a model with a context model
- **THEN** its tiles and results are those of the same model without context
