## ADDED Requirements

### Requirement: Roof windows go with their roof

A roof window SHALL belong to its roof's `roof:<storey>` unit, so it is drawn exactly when its roof
is (see _Which roofs are drawn_). It SHALL keep the window glazing and frame colours in every style,
as a wall window does.

#### Scenario: Hidden with the roof

- **WHEN** a roofed model with a roof window over its topmost storey is shown on that storey's notch
- **THEN** neither the roof nor the roof window is drawn

#### Scenario: Shown on the Roof notch

- **WHEN** the Roof notch is chosen
- **THEN** the roof window is drawn in the slope with its glass and frame colours

### Requirement: Roof window diff status

In Diff mode a roof window SHALL carry its own added, changed or removed status. Its outline and
ghost SHALL be drawn only when its roof would be, and flying to it SHALL choose the Roof notch first
when the selection does not draw its roof.

#### Scenario: Added roof window in Diff

- **WHEN** a revision adds a roof window and Diff mode is on, on the Roof notch
- **THEN** the changes panel lists the roof window as added, and it is drawn in the added colour

#### Scenario: Flying to a roof window

- **WHEN** the selection is on the topmost storey's notch and the user clicks a changed roof window
  in the changes panel
- **THEN** the Roof notch is chosen and the camera frames the roof window
