# Spec Delta

## ADDED Requirements

### Requirement: Context on the plan

A storey's plan SHALL draw each context mass whose height range contains the plan's cut height
(the storey's elevation plus the cut height) as a grey fill with a lighter outline, beneath
everything else on the plan, in a group whose `data-id` is the mass's id. Each context building
SHALL be labelled once with its name. Masses the cut misses SHALL NOT be drawn.

#### Scenario: Neighbour cut on the ground floor

- **WHEN** a context mass runs from below the ground floor to above its cut height
- **THEN** the ground-floor plan draws its footprint in the context grey, labelled with its context
  building's name

#### Scenario: Neighbour's rear extension below the first floor

- **WHEN** a context mass's `top` is below the first floor's cut height
- **THEN** the first-floor plan does not draw it

### Requirement: Context band on the plan sheet

Context SHALL NOT change a plan's drawing extent, its overall dimensions or its scale. Where a drawn
context mass lies outside the drawing extent, the plan sheet SHALL grow on that side by a fixed
context band of 2000 mm, as railings widen the sheet and not the viewer's overlay. Each drawn mass
SHALL be clipped to the drawing extent plus the band, with a break line where the clip cuts it. A
storey whose cut draws no context SHALL keep the sheet it has without context.

#### Scenario: A long terrace

- **WHEN** a context mass runs 20 m beyond the building's party wall
- **THEN** the sheet is 2000 mm wider on that side only, the mass is drawn up to the band's edge with
  a break line there, and the overall dimensions are the building's

#### Scenario: No context on a storey

- **WHEN** no context mass is cut at a storey's cut height
- **THEN** that storey's plan is the same size as without context

### Requirement: Context stays off the viewer's plan overlay

`renderFloor`, `renderWallTops` and `renderPlanAnnotations` SHALL NOT draw context, so the viewer's
plan-style overlay is unchanged. The plan-versus-3D comparison SHALL compare plans drawn without
context against top views with the **Context** switch off.

#### Scenario: Overlay unchanged

- **WHEN** the viewer builds its plan-style overlay for a storey of a model with a context building
- **THEN** the overlay is what it is for the same model without context

#### Scenario: Comparison unchanged

- **WHEN** the plan-versus-3D comparison runs on a model with a context building
- **THEN** its tiles and results are those of the same model without context
