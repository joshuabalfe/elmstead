## MODIFIED Requirements

### Requirement: Plan style

Interactively, the viewer SHALL use a plan style by default:

- each shown storey's room fills and door swings as its floor, at its own level, hiding the storeys below;
- wall tops, the wall's own sill faces and every face of an external sill board in the plan's
  charcoal, unlit;
- the plan's wall pieces, door gaps — a sliding door's gap carrying its leaf lines and a rolling
  door's gap its curtain line and guide blocks, which lie inside the opening — and window symbols 5 mm above the flat wall tops;
- the topmost shown storey's room names and areas as camera-facing labels, and its dimensions on a plane, at its ceiling, with no lower storey's labels drawn;
- a white background and no grid.

`?style=<id>` SHALL force any of the viewer's styles (see _Viewer styles_), and the **Style**
selector SHALL change it at any time.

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
- **THEN** the wall's top and the whole board are charcoal, one block

#### Scenario: Sliding door in the top view

- **WHEN** the top view shows a storey with a sliding door
- **THEN** its opening reads as leaf lines in tracks, not a bare gap, because the wall-top gap
  carries them

#### Scenario: Rolling door in the top view

- **WHEN** the top view shows a storey with a rolling door
- **THEN** its opening reads as a curtain line with guide blocks, not a bare gap, because the
  wall-top gap carries them
