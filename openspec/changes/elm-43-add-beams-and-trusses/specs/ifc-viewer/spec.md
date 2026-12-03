# Spec Delta

## ADDED Requirements

### Requirement: Structural presentation

The viewer SHALL recognise a beam's and a truss's structure colour as structural and show it in that
colour in 3D and in plan style. The plan overlay SHALL NOT draw beams or trusses and SHALL NOT
change because of them. Structural pixels SHALL classify as neither wall, room nor paper in the
plan-versus-3D comparison, so the comparison skips them. Plan style SHALL give structural material
no special recolour.

#### Scenario: Beam in 3D

- **WHEN** the viewer shows a model with a beam in 3D or `?style=ifc`
- **THEN** the beam appears in the structure colour

#### Scenario: Truss in 3D

- **WHEN** the viewer shows a model with a truss in 3D or `?style=ifc`
- **THEN** its top chords and collar appear in the structure colour

#### Scenario: Structural in plan style

- **WHEN** the viewer shows a model with beams and trusses in plan style
- **THEN** they appear as IFC geometry in the structure colour, and the plan overlay is unchanged

#### Scenario: Structural pixels are not compared

- **WHEN** the plan-versus-3D comparison sees the structure colour
- **THEN** it classifies as neither wall, room nor paper and is skipped

### Requirement: Structural storey visibility and framing

A beam's and a truss's parts SHALL be hidden and shown with their storey, like its other geometry.
A truss's assembly carries no body, and its members carry the truss's id. A drawn beam or truss
SHALL count towards the storey's framed height, and its lowest point towards the framed bottom. One
outside the walls, slabs and rooms SHALL widen the shown bounds for 3D views and walk entry. In Diff
mode each beam and truss SHALL carry its own added, changed or removed status on all its parts.

#### Scenario: Hiding the structural storey

- **WHEN** a storey with a beam and a truss is hidden with `?storeys=` or the selector
- **THEN** the beam and both truss members are hidden with it

#### Scenario: Showing the structural storey

- **WHEN** that storey is shown again
- **THEN** the beam and the truss appear again

#### Scenario: Taller than the storey's walls

- **WHEN** a truss's apex is above the storey's walls
- **THEN** the framed view of that storey includes the apex

#### Scenario: Lower than the storey floor

- **WHEN** a beam hangs below its storey floor
- **THEN** the framed view of that storey includes its underside

#### Scenario: Outlying beam

- **WHEN** a beam reaches beyond the walls, slabs and rooms
- **THEN** the 3D views and walk entry include it in the framed bounds

#### Scenario: Added truss in Diff

- **WHEN** a revision adds a truss and Diff mode is on
- **THEN** the changes panel lists the truss as added, and its two chords and collar are drawn in
  the added colour

#### Scenario: Removed beam in Diff

- **WHEN** a revision removes a beam and Diff mode is on
- **THEN** the beam is drawn as a removed ghost from the base model
