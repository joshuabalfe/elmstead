# Spec Delta

## MODIFIED Requirements

### Requirement: Storey keyboard shortcut

Arrow Up SHALL show the next storey above the highest storey now shown, and Arrow Down SHALL hide the highest storey now shown, each with the same effect as choosing the resulting floor in the storey selector. The Roof notch SHALL count as the notch above the topmost storey: Arrow Up from the topmost storey SHALL choose it, and Arrow Down from it SHALL choose the topmost storey. Neither key SHALL wrap: Arrow Up at the top notch, and Arrow Down with only the lowest storey shown, SHALL do nothing.

#### Scenario: Step up

- **WHEN** a two-storey model shows only its ground storey and the user presses Arrow Up
- **THEN** both storeys are drawn, the selector shows the upper storey, the URL has no `storeys` parameter, and the camera has not moved

#### Scenario: Step down

- **WHEN** every storey of a two-storey model is shown and the user presses Arrow Down
- **THEN** only the ground storey is drawn, the selector shows it, `?storeys=` names it, and the camera has not moved

#### Scenario: No wrap at the top

- **WHEN** a model without a roof shows its topmost storey and the user presses Arrow Up
- **THEN** nothing changes

#### Scenario: Up to the roof

- **WHEN** a model with a roof shows its topmost storey and the user presses Arrow Up
- **THEN** the Roof notch is chosen and the roof is drawn; a further Arrow Up does nothing

#### Scenario: Down from the roof

- **WHEN** the Roof notch is chosen and the user presses Arrow Down
- **THEN** the topmost storey is chosen and the roofs over it are hidden

#### Scenario: No wrap at the bottom

- **WHEN** only the lowest storey is shown and the user presses Arrow Down
- **THEN** nothing changes

#### Scenario: Custom selection

- **WHEN** `?storeys=` shows a set no floor's prefix describes and the user presses Arrow Up or Arrow Down
- **THEN** the step starts from the highest storey shown, and the result is a floor's prefix

## ADDED Requirements

### Requirement: Roof presentation

The viewer SHALL recognise roof planes through `STYLES.roof` and present them in their IFC colour in
every style. The plan style SHALL NOT patch their tops. Roof planes SHALL belong to their roof's
storey. A drawn roof's outline points SHALL count towards the shown bounds, and a hidden roof's SHALL
NOT, so a hidden roof's overhang never widens the frame. Choosing a notch SHALL NOT re-frame the
camera.

#### Scenario: Roof in 3D

- **WHEN** the viewer shows a roofed model on the Roof notch, in `?style=ifc`
- **THEN** the roof planes appear in the roof colour

#### Scenario: Roof in plan style

- **WHEN** the plan style shows a roofed model on the Roof notch
- **THEN** the roof keeps its colour, and its upward faces are neither painted charcoal nor discarded

#### Scenario: Overhang framed

- **WHEN** a drawn roof overhangs every wall of the shown storeys
- **THEN** the shown bounds include the overhang

#### Scenario: Front view on the Roof notch

- **WHEN** the interactive viewer shows the front view on the Roof notch
- **THEN** the framed height reaches the roof's top, so its ridge is not cut off

#### Scenario: Hidden overhang

- **WHEN** a roof that overhangs its walls is not drawn, because the selection is on its storey's
  notch
- **THEN** the shown bounds, and so the top view's framing, are as if the roof were not there

### Requirement: Roof notch

A model with a roof SHALL have a **Roof** notch above its topmost storey in the storey selector.
Choosing it SHALL show every storey and every roof, with the section sweep and without moving the
camera, and SHALL be written to the URL as `?roof=1` with no `storeys` parameter. Choosing any storey
SHALL clear `roof`. A single storey with a roof SHALL therefore have an enabled selector of two
notches.

#### Scenario: Choosing the roof

- **WHEN** a roofed model shows its topmost storey and the user chooses the Roof notch
- **THEN** every storey and the roof are drawn, the URL has `roof=1` and no `storeys`, and the
  camera has not moved

#### Scenario: Back to the top floor

- **WHEN** the Roof notch is chosen and the user chooses the topmost storey
- **THEN** the roof is hidden, the URL has neither `roof` nor `storeys`, and the picture is exactly
  as before the roof was chosen

#### Scenario: Model without roofs

- **WHEN** the shown model has no roofs
- **THEN** the selector has no Roof notch and the viewer's output is unchanged

#### Scenario: Storeys with the Roof notch's roofs

- **WHEN** the viewer is opened with `?roof=1` and a `?storeys=` list
- **THEN** the selector shows a custom value, and Arrow Up from it chooses the Roof notch

#### Scenario: Single storey with a roof

- **WHEN** the shown model has a single storey with a roof
- **THEN** the selector has two notches, the storey and Roof, and is enabled

### Requirement: Which roofs are drawn

A roof SHALL be drawn when its storey is shown and either the Roof notch is chosen or a storey above
its storey is shown. A roof over the topmost storey is therefore drawn only on the Roof notch, and a
roof over a lower storey, such as a single-storey outrigger, appears once the selection reaches the
storey above it.

#### Scenario: Outrigger roof below the top floor

- **WHEN** a model has a roof on its ground storey and the user chooses the first floor
- **THEN** the ground storey's roof is drawn beside the first floor, and the main roof is not

#### Scenario: Roof hides with its storey

- **WHEN** `?storeys=` shows only storeys below a roof's storey, with `roof=1`
- **THEN** the roof is not drawn

### Requirement: Default roof selection

Interactively, with no `roof` or `storeys` parameter, the viewer SHALL open on the topmost storey, so
the top view reads as that storey's plan. In snapshots with no `storeys` parameter it SHALL open on
the Roof notch, so `render`'s snapshots show the building with its roof. `?roof=0|1` SHALL override
either default, and a `?storeys=` selection SHALL open on that selection, with the roof notch only
when `roof=1` is also given.

#### Scenario: Interactive default

- **WHEN** the interactive viewer opens a roofed model with no `roof` or `storeys` parameter
- **THEN** the topmost storey is chosen, no roof over it is drawn, and the top view reads like that
  storey's plan

#### Scenario: Snapshots show the roof

- **WHEN** `render` writes a roofed model's snapshots
- **THEN** the corner and top snapshots show the roof in its colour

#### Scenario: Snapshot override

- **WHEN** the viewer is opened with `?snapshot=1&roof=0`
- **THEN** the roof over the topmost storey is not drawn

#### Scenario: Plan and 3D comparison

- **WHEN** the plan-versus-3D test renders the top view of a roofed storey with flat walls, as a
  snapshot with `?storeys=` naming that storey alone
- **THEN** its roof is not drawn, and the comparison is the same as without the roof

### Requirement: Roof diff status reaches its planes

In Diff mode, a roof's added, changed or removed status SHALL colour each of its planes, because the
`IfcRoof` that carries the roof's id has no geometry. A removed roof's planes, and a plane a changed
roof lost, SHALL be drawn as ghosts. A roof's outlines and ghosts SHALL be drawn only when its roof
would be (see _Which roofs are drawn_), and flying to a roof SHALL frame its planes, choosing the
Roof notch first when the selection does not draw it.

#### Scenario: Changed pitch

- **WHEN** a revision changes one plane's pitch and Diff mode is on
- **THEN** the changes panel lists the roof as changed, and its planes are drawn in the changed
  colour

#### Scenario: Removed roof

- **WHEN** a revision removes a roof and Diff mode is on
- **THEN** the roof's planes are drawn as removed ghosts from the base model

#### Scenario: A lost plane

- **WHEN** a revision keeps a gable's rear plane and drops its front one
- **THEN** the roof is listed as changed and the dropped plane is drawn as a ghost

#### Scenario: Hidden roof in Diff

- **WHEN** a revision changes or removes the main roof and the selection is on the attic's notch
- **THEN** no outline or ghost of that roof is drawn, so the picture matches an unchanged revision

#### Scenario: Flying to a roof

- **WHEN** the selection is on the attic's notch and the user clicks the changed roof in the changes
  panel
- **THEN** the Roof notch is chosen and the camera frames the roof's planes
