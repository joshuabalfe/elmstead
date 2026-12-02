# Spec Delta

## ADDED Requirements

### Requirement: Dormers go with their storey

A dormer SHALL belong to its storey's unit, so its 3D parts are drawn exactly when its storey is
shown, including on that storey's own notch with the host roof hidden. Its parts SHALL keep the wall,
roof, glazing and frame colours in every style, and plan style SHALL give its walls (including the
back wall) and roof the treatment it gives other walls and roofs. A drawn dormer's geometry SHALL
count towards the camera's framed bounds and its storey's height; the plan bounds SHALL NOT change.

#### Scenario: Shown on its storey's notch

- **WHEN** a roofed model with a dormer over its topmost storey is shown on that storey's notch
- **THEN** the dormer is drawn with its front wall from the floor, its cheeks, back wall, roof and
  window, while the host roof is not drawn

#### Scenario: Shown on the Roof notch

- **WHEN** the Roof notch is chosen
- **THEN** the dormer is drawn with its front wall, cheeks, back wall, roof and window in their
  colours

#### Scenario: Taller than the storey

- **WHEN** a drawn dormer's ridge rises above the storey's walls
- **THEN** the front view on that storey's notch includes the dormer, and its ridge is not cut off

#### Scenario: Plan style

- **WHEN** the plan style shows a dormered storey
- **THEN** the dormer's walls and roof are treated as walls and roofs, with no new presentation

#### Scenario: Plan bounds unchanged

- **WHEN** a dormer is drawn with its storey
- **THEN** the viewer's plan bounds are the same as without it

### Requirement: Dormer diff status

In Diff mode a dormer SHALL carry its own added, changed or removed status on all its parts. Its
outline and ghost SHALL be drawn only when its storey would be, and flying to it SHALL choose its
storey's notch when that is not shown.

#### Scenario: Added dormer in Diff

- **WHEN** a revision adds a dormer and Diff mode is on, on its storey's notch
- **THEN** the changes panel lists the dormer as added, and its walls, roof and window are drawn in
  the added colour

#### Scenario: Removed dormer

- **WHEN** a revision removes a dormer and Diff mode is on
- **THEN** the dormer's parts are drawn as removed ghosts from the base model

#### Scenario: Hidden dormer in Diff

- **WHEN** a revision changes a dormer and its storey is hidden
- **THEN** no outline or ghost of the dormer is drawn, so the picture matches an unchanged revision

#### Scenario: Flying to a dormer

- **WHEN** the user clicks a changed dormer in the changes panel while its storey is hidden
- **THEN** its storey's notch is chosen and the camera frames the dormer's parts
