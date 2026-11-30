# Spec Delta

## ADDED Requirements

### Requirement: Roof presentation

The viewer SHALL recognise roof planes through `STYLES.roof` and present them in their IFC colour in
every style. The plan style SHALL NOT patch their tops. Roof planes SHALL belong to their roof's
storey, hiding when it is hidden, and their outline points SHALL count towards the shown bounds and
that storey's top.

#### Scenario: Roof in 3D

- **WHEN** the viewer shows a roofed model with the roof shown, in `?style=ifc`
- **THEN** the roof planes appear in the roof colour

#### Scenario: Roof in plan style

- **WHEN** the plan style shows a roofed model with the roof shown
- **THEN** the roof keeps its colour, and its upward faces are neither painted charcoal nor discarded

#### Scenario: Roof hides with its storey

- **WHEN** the roof's storey is hidden by the storey selector
- **THEN** its roof planes are hidden, whatever the Show Roof switch says

#### Scenario: Overhang framed

- **WHEN** a roof overhangs every wall of the shown storeys
- **THEN** the shown bounds include the overhang

### Requirement: Show Roof switch

The viewer SHALL offer a **Show Roof** switch, written to `?roof=0|1`, that shows or hides every roof
plane without moving the camera. Its default SHALL follow the presentation: off in plan style, so
the top view reads as the topmost shown storey's plan, and on in IFC style, so `render`'s snapshots
show the roof. `?roof=` SHALL override either default. The switch SHALL be disabled for a model with
no roofs.

#### Scenario: Interactive default

- **WHEN** the interactive viewer opens a roofed model with no `roof` parameter
- **THEN** the roof is hidden, the switch is off, and the top view reads like the topmost storey's
  plan

#### Scenario: Turning the roof on

- **WHEN** the user turns Show Roof on
- **THEN** the roof planes of every shown storey are drawn, the URL gains `roof=1`, and the camera
  has not moved

#### Scenario: Snapshots show the roof

- **WHEN** `render` writes a roofed model's snapshots
- **THEN** the corner and top snapshots show the roof in its colour

#### Scenario: Snapshot in plan style

- **WHEN** the viewer is opened with `?view=top&snapshot=1&style=plan` on a roofed model
- **THEN** the roof is hidden

#### Scenario: Interactive IFC style

- **WHEN** the interactive viewer is opened with `?style=ifc` on a roofed model and no `roof`
  parameter
- **THEN** the roof is shown

#### Scenario: Snapshot override

- **WHEN** the viewer is opened with `?snapshot=1&roof=0`
- **THEN** the roof is hidden

#### Scenario: Model without roofs

- **WHEN** the shown model has no roofs
- **THEN** the switch is disabled and the viewer's output is unchanged

#### Scenario: Plan and 3D comparison

- **WHEN** the plan-versus-3D test renders the top view of a roofed storey with flat walls, as a
  plan-style snapshot
- **THEN** the roof is hidden by the plan-style default, and the comparison is the same as without
  the roof

### Requirement: Roof diff status reaches its planes

In Diff mode, a roof's added, changed or removed status SHALL colour each of its planes, because the
`IfcRoof` that carries the roof's id has no geometry. A removed roof's planes SHALL be drawn as
ghosts.

#### Scenario: Changed pitch

- **WHEN** a revision changes one plane's pitch and Diff mode is on
- **THEN** the changes panel lists the roof as changed, and its planes are drawn in the changed
  colour

#### Scenario: Removed roof

- **WHEN** a revision removes a roof and Diff mode is on
- **THEN** the roof's planes are drawn as removed ghosts from the base model
