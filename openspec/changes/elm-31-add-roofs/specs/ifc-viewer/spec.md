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
plane without moving the camera. It SHALL be off by default interactively, so the top view reads as
the topmost shown storey's plan. It SHALL be on by default in snapshots. `?roof=` SHALL override
either default. The switch SHALL be disabled for a model with no roofs.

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

#### Scenario: Snapshot override

- **WHEN** the viewer is opened with `?snapshot=1&roof=0`
- **THEN** the roof is hidden

#### Scenario: Model without roofs

- **WHEN** the shown model has no roofs
- **THEN** the switch is disabled and the viewer's output is unchanged

#### Scenario: Plan and 3D comparison

- **WHEN** the plan-versus-3D test renders a roofed storey's top view
- **THEN** the roof is hidden by the interactive default, and the comparison is the same as without
  the roof
