# Spec Delta

## ADDED Requirements

### Requirement: Surround presentation

The viewer SHALL recognise a surround's colour as a surround and show it in that colour in 3D and
in plan style. The plan overlay SHALL NOT draw surrounds and SHALL NOT change because of them.
Surround pixels SHALL classify as neither wall, room nor paper in the plan-versus-3D comparison, so
the comparison skips them. Plan style SHALL give surround material no special recolour. A surround
SHALL NOT be treated as a roof part: roof selection SHALL neither draw nor hide it.

#### Scenario: Surround in 3D

- **WHEN** the viewer shows a model with a surround in 3D or `?style=ifc`
- **THEN** the surround appears in the surround colour

#### Scenario: Surround in plan style

- **WHEN** the viewer shows a model with a surround in plan style
- **THEN** it appears as IFC geometry in the surround colour, and the plan overlay is unchanged

#### Scenario: Surround pixels are not compared

- **WHEN** the plan-versus-3D comparison sees the surround colour
- **THEN** it classifies as neither wall, room nor paper and is skipped

#### Scenario: Surround is not a roof

- **WHEN** the viewer's roof selection draws or hides its storey's roofs
- **THEN** the surround is unaffected

### Requirement: Surround storey visibility and framing

A surround SHALL be hidden and shown with its storey, like its other geometry. A drawn surround
SHALL count towards the storey's framed height and towards its lowest point. One outside the walls,
slabs and rooms SHALL widen the shown bounds for 3D views and walk entry. In Diff mode each surround
SHALL carry its own added, changed or removed status.

#### Scenario: Hiding the storey

- **WHEN** a storey with a surround is hidden with `?storeys=` or the selector
- **THEN** the surround is hidden with it

#### Scenario: Showing the storey

- **WHEN** that storey is shown again
- **THEN** the surround appears again

#### Scenario: Surround above the storey's walls

- **WHEN** a surround's head top is above its storey's walls
- **THEN** the framed view of that storey includes the top

#### Scenario: Outlying surround

- **WHEN** a surround's band stands beyond the walls, slabs and rooms
- **THEN** the 3D views and walk entry include it in the framed bounds

#### Scenario: Added surround in Diff

- **WHEN** a revision adds a surround and Diff mode is on
- **THEN** the changes panel lists the surround as added, and it is drawn in the added colour

#### Scenario: Removed surround in Diff

- **WHEN** a revision removes a surround and Diff mode is on
- **THEN** the surround is drawn as a removed ghost from the base model
