# Spec Delta

## ADDED Requirements

### Requirement: Dormer walls with the storey, dormer roof with the roof

A dormer's front wall, cheeks and window SHALL belong to its storey's unit, so they are
drawn exactly when the storey is shown. Its roof slab SHALL belong to its host roof's
`roof:<storey>` unit, so it is drawn exactly when its roof is. On the storey's own notch the walls
and window are drawn with the host roof and the dormer roof hidden; on the Roof notch all parts are
drawn. The parts SHALL keep the wall, roof, glazing and frame colours in every style, and plan style
SHALL give the walls and roof the treatment it gives other walls and roofs.
A drawn dormer's walls SHALL count towards the storey's framed height and its roof towards the roof's;
the plan bounds SHALL NOT change.

#### Scenario: Shown on the storey's notch

- **WHEN** a roofed model with a dormer over its topmost storey is shown on that storey's notch
- **THEN** the front wall from the floor, the cheeks and the window are drawn, and
  the dormer roof and the host roof are hidden

#### Scenario: Shown on the Roof notch

- **WHEN** the Roof notch is chosen
- **THEN** the dormer roof is drawn with the host roof, above the already drawn walls and window

#### Scenario: Taller than the storey

- **WHEN** a drawn dormer's walls rise above the storey's walls
- **THEN** the front view on that storey's notch includes them, and the dormer roof is not cut off
  on the Roof notch

#### Scenario: Plan style

- **WHEN** the plan style shows a dormered model
- **THEN** the dormer's walls and roof are treated as walls and roofs, with no new presentation

#### Scenario: Plan bounds unchanged

- **WHEN** a dormer is drawn with its storey
- **THEN** the viewer's plan bounds are the same as without it

### Requirement: Dormer diff status

In Diff mode a dormer SHALL carry its own added, changed or removed status on all its parts. Its
outline and ghost SHALL follow its roof, and flying to it SHALL choose the Roof notch first when the
selection does not draw its roof.

#### Scenario: Added dormer in Diff

- **WHEN** a revision adds a dormer and Diff mode is on, on the Roof notch
- **THEN** the changes panel lists the dormer as added, and its walls, roof and window are drawn in
  the added colour

#### Scenario: Removed dormer

- **WHEN** a revision removes a dormer and Diff mode is on
- **THEN** the dormer's parts are drawn as removed ghosts from the base model

#### Scenario: Hidden dormer in Diff

- **WHEN** a revision changes a dormer and its roof is hidden
- **THEN** no outline or ghost of the dormer is drawn, so the picture matches an unchanged revision

#### Scenario: Flying to a dormer

- **WHEN** the user clicks a changed dormer in the changes panel while its roof is hidden
- **THEN** the Roof notch is chosen and the camera frames the dormer's parts
