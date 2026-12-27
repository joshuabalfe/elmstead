# Spec Delta

## ADDED Requirements

### Requirement: Canopy presentation

The viewer SHALL recognise a canopy's colour as a canopy and show it in that colour in 3D and in
plan style. The plan overlay SHALL NOT draw canopies and SHALL NOT change because of them. Canopy
pixels SHALL classify as neither wall, room nor paper in the plan-versus-3D comparison, so the
comparison skips them. Plan style SHALL give canopy material no special recolour. A canopy SHALL
NOT be treated as a roof part: roof selection SHALL neither draw nor hide it.

#### Scenario: Canopy in 3D

- **WHEN** the viewer shows a model with a canopy in 3D or `?style=ifc`
- **THEN** the canopy appears in the canopy colour

#### Scenario: Canopy in plan style

- **WHEN** the viewer shows a model with a canopy in plan style
- **THEN** it appears as IFC geometry in the canopy colour, and the plan overlay is unchanged

#### Scenario: Canopy pixels are not compared

- **WHEN** the plan-versus-3D comparison sees the canopy colour
- **THEN** it classifies as neither wall, room nor paper and is skipped

#### Scenario: Canopy is not a roof

- **WHEN** the viewer's roof selection draws or hides its storey's roofs
- **THEN** the canopy is unaffected

### Requirement: Canopy storey visibility and framing

A canopy SHALL be hidden and shown with its storey, like its other geometry. A drawn canopy SHALL
count towards the storey's framed height and towards its lowest point (a corbel's underside). One
outside the walls, slabs and rooms SHALL widen the shown bounds for 3D views and walk entry. In
Diff mode each canopy SHALL carry its own added, changed or removed status.

#### Scenario: Hiding the storey

- **WHEN** a storey with a canopy is hidden with `?storeys=` or the selector
- **THEN** the canopy is hidden with it

#### Scenario: Showing the storey

- **WHEN** that storey is shown again
- **THEN** the canopy appears again

#### Scenario: Canopy above the storey's walls

- **WHEN** a canopy's board top is above its storey's walls
- **THEN** the framed view of that storey includes the top

#### Scenario: Corbels below the board

- **WHEN** a canopy carries corbels
- **THEN** the framed view of that storey includes their underside

#### Scenario: Outlying canopy

- **WHEN** a canopy projects beyond the walls, slabs and rooms
- **THEN** the 3D views and walk entry include it in the framed bounds

#### Scenario: Added canopy in Diff

- **WHEN** a revision adds a canopy and Diff mode is on
- **THEN** the changes panel lists the canopy as added, and it is drawn in the added colour

#### Scenario: Removed canopy in Diff

- **WHEN** a revision removes a canopy and Diff mode is on
- **THEN** the canopy is drawn as a removed ghost from the base model
