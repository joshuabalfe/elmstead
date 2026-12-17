# Spec Delta

## ADDED Requirements

### Requirement: Chimney presentation

The viewer SHALL recognise a chimney's colour as a chimney and show it in that colour in 3D and in
plan style. The plan overlay SHALL NOT draw chimneys and SHALL NOT change because of them. Chimney
pixels SHALL classify as neither wall, room nor paper in the plan-versus-3D comparison, so the
comparison skips them. Plan style SHALL give chimney material no special recolour.

#### Scenario: Chimney in 3D

- **WHEN** the viewer shows a model with a chimney in 3D or `?style=ifc`
- **THEN** the chimney appears in the chimney colour

#### Scenario: Chimney in plan style

- **WHEN** the viewer shows a model with a chimney in plan style
- **THEN** it appears as IFC geometry in the chimney colour, and the plan overlay is unchanged

#### Scenario: Chimney pixels are not compared

- **WHEN** the plan-versus-3D comparison sees the chimney colour
- **THEN** it classifies as neither wall, room nor paper and is skipped

### Requirement: Chimney storey visibility and framing

A chimney SHALL be hidden and shown with its storey, like its other geometry, even when it reaches
other storeys. A drawn chimney SHALL count towards the storey's framed height and towards its
lowest point. One outside the walls, slabs and rooms SHALL widen the shown bounds for 3D views and
walk entry. In Diff mode each chimney SHALL carry its own added, changed or removed status. The
storey section plane SHALL clear a chimney on the topmost storey, so its cap and pots are not cut
off at the roof; on a storey with another above it, the plane SHALL stop at that storey's top as
for any storey-spanning element.

#### Scenario: Hiding the storey

- **WHEN** a storey with a chimney is hidden with `?storeys=` or the selector
- **THEN** the chimney is hidden with it

#### Scenario: Showing the storey

- **WHEN** that storey is shown again
- **THEN** the chimney appears again

#### Scenario: Chimney taller than the storey

- **WHEN** a chimney's top is above its storey's walls
- **THEN** the framed view of that storey includes the top

#### Scenario: A stack above the top storey's walls

- **WHEN** the topmost storey is shown and its chimney rises above its walls and roof
- **THEN** the section plane clears the stack's top, so its cap and pots are drawn in full

#### Scenario: Chimney below the storey floor

- **WHEN** a chimney's bottom is below its storey's floor
- **THEN** the framed view of that storey includes the bottom

#### Scenario: Outlying chimney

- **WHEN** a chimney stands outside the walls, slabs and rooms
- **THEN** the 3D views and walk entry include it in the framed bounds

#### Scenario: Added chimney in Diff

- **WHEN** a revision adds a chimney and Diff mode is on
- **THEN** the changes panel lists the chimney as added, and it is drawn in the added colour

#### Scenario: Removed chimney in Diff

- **WHEN** a revision removes a chimney and Diff mode is on
- **THEN** the chimney is drawn as a removed ghost from the base model
