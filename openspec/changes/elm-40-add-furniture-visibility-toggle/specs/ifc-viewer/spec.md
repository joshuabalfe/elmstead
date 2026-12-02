# Spec Delta

## ADDED Requirements

### Requirement: Furniture visibility switch

The viewer SHALL provide a **Furniture** switch and `?furnishings=0|1` that hide or show every
furnishing — furniture and sanitary fittings alike — on every shown storey. The switch SHALL be on
by default, including in snapshots, and `?furnishings=0` SHALL start it off. The existing
`?furniture=0|1` parameter SHALL continue to control furnishing labels only.

#### Scenario: Default

- **WHEN** the viewer is opened with no `furnishings` override
- **THEN** every furnishing is drawn and the **Furniture** switch is on

#### Scenario: Furniture off

- **WHEN** the viewer is opened with `?furnishings=0`
- **THEN** no furnishing geometry is drawn on any shown storey, while walls, floors, railings and
  stairs are drawn as before

#### Scenario: Switched off in the viewer

- **WHEN** the user turns **Furniture** off and then on
- **THEN** every furnishing on the shown storeys disappears and comes back, and no other element
  changes

#### Scenario: A storey change keeps furniture hidden

- **WHEN** furniture is hidden and the user shows another storey
- **THEN** that storey's furnishings are hidden too, and the storey's other elements follow the
  storey selection as they normally do

#### Scenario: Snapshot that asks for an unfurnished room

- **WHEN** the viewer is opened with `?snapshot=1&furnishings=0`
- **THEN** the snapshot has no furnishing geometry

### Requirement: Furniture labels follow the furniture switch

When furniture is hidden, furnishing labels SHALL NOT be drawn, whatever the **Furniture Labels**
switch and `?furniture=` say. Hiding furniture SHALL NOT change the **Furniture Labels** switch's own
state, and showing furniture again SHALL restore the labels it asks for.

#### Scenario: Furniture off with labels on

- **WHEN** the viewer is opened with `?furnishings=0` and furnishing labels are on
- **THEN** no furnishing label is drawn and the **Furniture Labels** switch still reads on

#### Scenario: Furniture back on

- **WHEN** furniture is hidden with furnishing labels on, and the user turns **Furniture** back on
- **THEN** the furnishing labels are drawn again

#### Scenario: Labels off independently

- **WHEN** furniture is shown and the user turns **Furniture Labels** off
- **THEN** the furnishing geometry is still drawn, as it is today

### Requirement: Nested furniture-labels switch

The **Furniture Labels** switch SHALL be drawn as a child of **Furniture**, indented
beneath it, and SHALL be disabled while furniture is hidden. Its checked state SHALL be unchanged by
the parent, so it still shows the choice that takes effect when furniture returns.

#### Scenario: Child of the furniture switch

- **WHEN** the viewer shows its controls
- **THEN** **Furniture Labels** is drawn indented beneath **Furniture**

#### Scenario: Disabled while furniture is hidden

- **WHEN** the user turns **Furniture** off
- **THEN** **Furniture Labels** is disabled and greyed out, and its checked state is unchanged

#### Scenario: Enabled when furniture returns

- **WHEN** the user turns **Furniture** back on after hiding it
- **THEN** **Furniture Labels** is enabled again, showing the state it had before

### Requirement: Hidden furniture in Diff

While furniture is hidden, a revision's Diff SHALL NOT draw an outline or ghost for a furnishing,
and SHALL still draw the Diff for every other element. Showing furniture SHALL restore the
furnishing outlines and ghosts.

#### Scenario: Diff with furniture hidden

- **WHEN** a revision is shown with Diff on, furniture hidden and a furnishing added or changed
- **THEN** the furnishing has no diff outline, while the revision's other changes still show theirs

#### Scenario: Removed furnishing

- **WHEN** a revision removes a furnishing and furniture is hidden
- **THEN** the removed furnishing's ghost is hidden too

## MODIFIED Requirements

### Requirement: Annotations from the model

When labels are on, the viewer SHALL read `out/<name>.building.json` and draw:

- the topmost shown storey's plan dimensions, lying flat at its ceiling (10 mm above its tallest wall);
- that storey's room names and areas as camera-facing billboards anchored at the same ceiling, each
  turned to face the camera directly in every view, and drawn in front of walls and furniture
  instead of being hidden by them;
- a compass pointing to true north.

Labels SHALL be on by default and off in snapshots. The **Room Labels** switch or `?labels=0|1` SHALL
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

### Requirement: Constraint visibility

Constraint labels and lines SHALL follow the **Show Constraints** switch and `?constraints=0|1`,
independently of the **Room Labels** switch and `?labels=0|1`. They SHALL be hidden by default,
interactively and in rendered snapshots, and SHALL show only when the switch is on or
`?constraints=1` is given. They SHALL follow the room labels' storey rule: only the topmost shown
storey's constraints are drawn, and hiding their storey hides them.

#### Scenario: Default

- **WHEN** the viewer opens with no `constraints` override
- **THEN** no constraint labels or lines are drawn

#### Scenario: Constraints toggle

- **WHEN** the user turns **Show Constraints** on, or opens the viewer with `?constraints=1`
- **THEN** the constraint labels and lines appear

#### Scenario: Constraints off

- **WHEN** the user turns **Show Constraints** off, or opens the viewer with `?constraints=0`
- **THEN** no constraint labels or lines are drawn

#### Scenario: Labels toggle leaves constraints alone

- **WHEN** constraints are on and the user turns room labels off, or opens the viewer with `?labels=0`
- **THEN** the constraint labels and lines remain visible

#### Scenario: Lower storey's constraints

- **WHEN** constraints are on and more than one storey is shown
- **THEN** only the topmost shown storey's constraint labels and lines are drawn

#### Scenario: Snapshot

- **WHEN** the viewer is opened with `?snapshot=1` and no `constraints` override
- **THEN** no constraint labels or lines are drawn

### Requirement: Furnishing labels have their own switch

Furnishing labels SHALL be on and off with the **Furniture Labels** switch and
`?furniture=0|1`, independently of the **Room Labels** switch and `?labels=0|1`, which control room
labels, dimensions and the compass and SHALL NOT change furnishing labels. Furnishing labels SHALL be
on by default, and off in snapshots unless `?furniture=1` asks for them. They SHALL follow the room
labels' storey rule: only the topmost shown storey's furnishing labels are drawn.

#### Scenario: Default

- **WHEN** the viewer is opened with no `furniture` or `labels` override
- **THEN** furnishing labels are drawn and the **Furniture Labels** switch is on

#### Scenario: Furniture labels off

- **WHEN** the viewer is opened with `?furniture=0`
- **THEN** no furnishing label is drawn, the furnishing is still drawn, and room labels are unaffected

#### Scenario: Room labels off

- **WHEN** the viewer is opened with `?labels=0`
- **THEN** furnishing labels are still drawn

#### Scenario: The switches are independent

- **WHEN** the user turns **Furniture Labels** off, then back on, and turns **Room Labels** off
- **THEN** each switch changes only its own labels, and the other switch's state does not change

#### Scenario: Snapshot

- **WHEN** the viewer is opened with `?snapshot=1`
- **THEN** no furnishing labels are drawn

#### Scenario: Snapshot that asks

- **WHEN** the viewer is opened with `?snapshot=1&furniture=1`
- **THEN** furnishing labels are drawn

#### Scenario: Lower storey

- **WHEN** more than one storey is shown and a lower storey has a furnishing
- **THEN** that furnishing's label is not drawn
