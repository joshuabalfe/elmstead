# Spec Delta

## ADDED Requirements

### Requirement: Drainage presentation

The viewer SHALL recognise a gutter's and a downpipe's drainage colour as drainage and show it in
that colour in 3D and in plan style. The plan overlay SHALL NOT draw gutters or downpipes and SHALL
NOT change because of them. Drainage pixels SHALL classify as neither wall, room nor paper in the
plan-versus-3D comparison, so the comparison skips them. Plan style SHALL give drainage material no
special recolour.

#### Scenario: Gutter in 3D

- **WHEN** the viewer shows a model with a gutter in 3D or `?style=ifc`
- **THEN** the gutter appears in the drainage colour

#### Scenario: Downpipe in 3D

- **WHEN** the viewer shows a model with a downpipe in 3D or `?style=ifc`
- **THEN** the downpipe appears in the drainage colour

#### Scenario: Drainage in plan style

- **WHEN** the viewer shows a model with a gutter and a downpipe in plan style
- **THEN** they appear as IFC geometry in the drainage colour, and the plan overlay is unchanged

#### Scenario: Drainage pixels are not compared

- **WHEN** the plan-versus-3D comparison sees the drainage colour
- **THEN** it classifies as neither wall, room nor paper and is skipped

### Requirement: Drainage storey visibility and framing

A gutter and a downpipe SHALL be hidden and shown with their storey, like its other geometry, even
when a downpipe reaches other storeys. A drawn gutter or downpipe SHALL count towards the storey's
framed height, and its lowest point towards the framed bottom. One outside the walls, slabs and
rooms SHALL widen the shown bounds for 3D views and walk entry. In Diff mode each gutter and
downpipe SHALL carry its own added, changed or removed status.

#### Scenario: Hiding the storey

- **WHEN** a storey with a gutter and a downpipe is hidden with `?storeys=` or the selector
- **THEN** the gutter and the downpipe are hidden with it

#### Scenario: Showing the storey

- **WHEN** that storey is shown again
- **THEN** the gutter and the downpipe appear again

#### Scenario: Downpipe taller than the storey

- **WHEN** a downpipe's top is above its storey's walls
- **THEN** the framed view of that storey includes the top

#### Scenario: Downpipe below the storey floor

- **WHEN** a downpipe's bottom is below its storey's floor
- **THEN** the framed view of that storey includes the bottom

#### Scenario: Outlying downpipe

- **WHEN** a downpipe stands outside the walls, slabs and rooms
- **THEN** the 3D views and walk entry include it in the framed bounds

#### Scenario: Added gutter in Diff

- **WHEN** a revision adds a gutter and Diff mode is on
- **THEN** the changes panel lists the gutter as added, and it is drawn in the added colour

#### Scenario: Removed downpipe in Diff

- **WHEN** a revision removes a downpipe and Diff mode is on
- **THEN** the downpipe is drawn as a removed ghost from the base model
