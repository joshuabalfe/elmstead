# Spec Delta

## ADDED Requirements

### Requirement: Dormers go with their roof

A dormer SHALL belong to its host roof's `roof:<storey>` unit, so its 3D parts are drawn exactly
when its roof is. Its parts SHALL keep the wall, roof, glazing and frame colours in every style, and
plan style SHALL give its walls (including the back wall) and roof the treatment it gives other walls
and roofs. A drawn dormer's geometry SHALL count towards the camera's framed bounds and its storey's
roof height; the plan bounds SHALL NOT change. The storey's plan floor layer SHALL show the dormer
indication even while its 3D parts are hidden.

#### Scenario: Hidden with the roof

- **WHEN** a roofed model with a dormer over its topmost storey is shown on that storey's notch
- **THEN** neither the roof nor the dormer's 3D parts is drawn, but the storey's plan floor layer
  still shows the dormer's opening, front wall and window

#### Scenario: Shown on the Roof notch

- **WHEN** the Roof notch is chosen
- **THEN** the dormer is drawn with its front wall, cheeks, back wall, roof and window in their
  colours

#### Scenario: Taller than the roof

- **WHEN** a drawn dormer's ridge rises above the host roof's highest point
- **THEN** the front view on the Roof notch includes the dormer, and its ridge is not cut off

#### Scenario: Plan style

- **WHEN** the plan style shows a dormered model on the Roof notch
- **THEN** the dormer's walls and roof are treated as walls and roofs, with no new presentation

#### Scenario: Plan bounds unchanged

- **WHEN** a dormer is drawn on the Roof notch
- **THEN** the viewer's plan bounds are the same as without it, and the storey's plan floor layer
  adds the dormer's opening, front wall and window

### Requirement: Dormer diff status

In Diff mode a dormer SHALL carry its own added, changed or removed status on all its parts. Its
outline and ghost SHALL be drawn only when its roof would be, and flying to it SHALL choose the
Roof notch first when the selection does not draw its roof.

#### Scenario: Added dormer in Diff

- **WHEN** a revision adds a dormer and Diff mode is on, on the Roof notch
- **THEN** the changes panel lists the dormer as added, and its walls, roof and window are drawn in
  the added colour

#### Scenario: Removed dormer

- **WHEN** a revision removes a dormer and Diff mode is on
- **THEN** the dormer's parts are drawn as removed ghosts from the base model

#### Scenario: Hidden dormer in Diff

- **WHEN** a revision changes a dormer and the selection is on its storey's notch
- **THEN** no outline or ghost of the dormer is drawn, so the picture matches an unchanged revision

#### Scenario: Flying to a dormer

- **WHEN** the selection is on the attic's notch and the user clicks a changed dormer in the changes
  panel
- **THEN** the Roof notch is chosen and the camera frames the dormer's parts
