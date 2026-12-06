# Spec Delta

## ADDED Requirements

### Requirement: External sill presentation

The viewer SHALL recognise a sill's IFC colour as a sill and show it in that colour in 3D and in
plan style, as it shows other IFC geometry. The plan overlay SHALL NOT draw sills and SHALL NOT
change because of them. Sill pixels SHALL classify as neither wall, room nor paper in the
plan-versus-3D comparison, so the comparison skips them. A sill SHALL be hidden with its window's
storey, and in Diff mode it SHALL follow its window's status.

#### Scenario: Sill in 3D

- **WHEN** the viewer shows a model with window sills in 3D or `?style=ifc`
- **THEN** each board appears in the sill colour

#### Scenario: Sill in plan style

- **WHEN** the viewer shows a model with window sills in plan style
- **THEN** the board appears as IFC geometry in the sill colour, not charcoal, and the plan overlay
  is unchanged

#### Scenario: Sill pixels are not compared

- **WHEN** the plan-versus-3D comparison sees the sill colour
- **THEN** it classifies as neither wall, room nor paper and is skipped

#### Scenario: Hiding the sill's storey

- **WHEN** a window's storey is hidden with `?storeys=` or the selector
- **THEN** its sill is hidden with it

#### Scenario: Changed window's sill

- **WHEN** Diff mode is on and a window with a sill is changed by the revision
- **THEN** the board is drawn with the window's pale colour and see-through, like its glazing

## MODIFIED Requirements

### Requirement: Plan style

Interactively, the viewer SHALL use a plan style:

- each shown storey's room fills and door swings as its floor, at its own level, hiding the storeys below;
- wall tops and the wall's own sill faces in the plan's charcoal, unlit, while an external sill
  board keeps its sill colour;
- the plan's wall pieces, door gaps and window symbols 5 mm above the flat wall tops;
- the topmost shown storey's room names and areas as camera-facing labels, and its dimensions on a plane, at its ceiling, with no lower storey's labels drawn;
- a white background and no grid.

`?style=ifc` or `?style=plan` SHALL force a style.

#### Scenario: Top view

- **WHEN** the interactive viewer shows the top view
- **THEN** it reads like the plan drawing of the topmost shown storey without cutting the model

#### Scenario: Upper storey alone

- **WHEN** only an upper storey is shown in the top view
- **THEN** its own room fills are the floor, at its own elevation

#### Scenario: Labels of a hidden storey

- **WHEN** a storey is hidden by `?storeys=`
- **THEN** its room names, areas and dimensions are hidden with it

#### Scenario: External sill in plan style

- **WHEN** the top view shows a wall with an external sill
- **THEN** the wall's top is charcoal, and the board outside it keeps the sill colour
