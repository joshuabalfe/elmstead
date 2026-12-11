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

### Requirement: Context does not change the plan's frame

Context SHALL NOT change a plan's extent or scale. A context mass that runs past the plan's frame
SHALL be clipped at the frame's edge.

#### Scenario: A long terrace

- **WHEN** a context mass runs 20 m beyond the building
- **THEN** the plan is the same size as without it, and the mass is drawn up to the frame's edge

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
