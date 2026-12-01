# Spec Delta

## MODIFIED Requirements

### Requirement: Annotations from the model

When labels are on, the viewer SHALL read `out/<name>.building.json` and draw:

- the topmost shown storey's plan dimensions, lying flat at its ceiling (10 mm above its tallest wall);
- that storey's room names and areas as camera-facing billboards anchored at the same ceiling, each
  turned to face the camera directly in every view, and drawn in front of walls and furniture
  instead of being hidden by them;
- a compass pointing to true north.

Labels SHALL be on by default and off in snapshots. The **Show Labels** switch or `?labels=0|1` SHALL
toggle them.

#### Scenario: Snapshot labels

- **WHEN** the viewer is opened with `?snapshot=1`
- **THEN** no room labels or dimensions are drawn

#### Scenario: Labels of a lower storey

- **WHEN** more than one storey is shown
- **THEN** only the topmost shown storey's room names, areas and dimensions are drawn

#### Scenario: Facing the camera

- **WHEN** the camera looks at a room from a low oblique angle
- **THEN** its label is a billboard facing the camera, not a plane lying in the ceiling

#### Scenario: Label behind a wall

- **WHEN** a wall lies between the camera and a room's label
- **THEN** the label is still drawn in front of the wall

### Requirement: Plan style

Interactively, the viewer SHALL use a plan style:

- each shown storey's room fills and door swings as its floor, at its own level, hiding the storeys below;
- wall tops and sills in the plan's charcoal, unlit;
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

### Requirement: Furnishing labels in 3D

When furnishing labels are on, the viewer SHALL draw each furnishing's label (see the furnishings
spec) as a camera-facing billboard centred over the furnishing and just above its top, which is its
storey's elevation plus its `elevationOffset` plus its height. It SHALL turn to face the camera
directly in every view and be drawn in front of walls and furniture instead of being hidden by them.

#### Scenario: Labels on

- **WHEN** the viewer shows a model with a sofa on its only storey, with furnishing labels on
- **THEN** a label reading `Sofa` and `2000 × 900 × 850` is drawn above the sofa

#### Scenario: Raised furnishing

- **WHEN** a shelf has `elevationOffset: 900`
- **THEN** its label sits above the shelf's raised top, not above its base

#### Scenario: Same text as the plan

- **WHEN** the viewer and the plan both show a furnishing
- **THEN** their label text is identical

#### Scenario: Facing the camera

- **WHEN** the camera looks at a furnishing from a low oblique angle
- **THEN** its label is a billboard facing the camera

#### Scenario: Label behind a wall

- **WHEN** a wall lies between the camera and a furnishing's label
- **THEN** the label is still drawn in front of the wall

## ADDED Requirements

### Requirement: Labels hide with their storey's roof

Room labels and furnishing labels SHALL NOT be drawn while a roof over their storey is drawn, which
is on the Roof notch for the topmost storey.

#### Scenario: Roof notch

- **WHEN** a roofed model is shown on the Roof notch with labels on
- **THEN** no room label and no furnishing label of the roofed storey is drawn

#### Scenario: Top floor of a roofed model

- **WHEN** the same model is shown on its top floor, with its roof not drawn
- **THEN** the room labels and furnishing labels are drawn

#### Scenario: Unroofed model

- **WHEN** a model with no roofs is shown
- **THEN** the Roof notch does not exist and its labels are unaffected

### Requirement: Labels hide in first-person mode

Room labels and furnishing labels SHALL NOT be drawn in first-person mode, and SHALL be drawn again
when the mode ends, as the hover label already does.

#### Scenario: Walking

- **WHEN** first-person mode is on
- **THEN** no room label and no furnishing label is drawn

#### Scenario: Leaving first-person mode

- **WHEN** first-person mode ends with labels on
- **THEN** the room labels and furnishing labels are drawn again
