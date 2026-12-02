# Spec Delta

## ADDED Requirements

### Requirement: Furniture visibility switch

The viewer SHALL provide a **Show Furniture** switch and `?furnishings=0|1` that hide or show every
furnishing — furniture and sanitary fittings alike — on every shown storey. The switch SHALL be on
by default, including in snapshots, and `?furnishings=0` SHALL start it off. The existing
`?furniture=0|1` parameter SHALL continue to control furnishing labels only.

#### Scenario: Default

- **WHEN** the viewer is opened with no `furnishings` override
- **THEN** every furnishing is drawn and the **Show Furniture** switch is on

#### Scenario: Furniture off

- **WHEN** the viewer is opened with `?furnishings=0`
- **THEN** no furnishing geometry is drawn on any shown storey, while walls, floors, railings and
  stairs are drawn as before

#### Scenario: Switched off in the viewer

- **WHEN** the user turns **Show Furniture** off and then on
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

When furniture is hidden, furnishing labels SHALL NOT be drawn, whatever the **Show Furniture
Labels** switch and `?furniture=` say. Hiding furniture SHALL NOT change the **Show Furniture
Labels** switch's own state, and showing furniture again SHALL restore the labels it asks for.

#### Scenario: Furniture off with labels on

- **WHEN** the viewer is opened with `?furnishings=0` and furnishing labels are on
- **THEN** no furnishing label is drawn and the **Show Furniture Labels** switch still reads on

#### Scenario: Furniture back on

- **WHEN** furniture is hidden with furnishing labels on, and the user turns **Show Furniture** back on
- **THEN** the furnishing labels are drawn again

#### Scenario: Labels off independently

- **WHEN** furniture is shown and the user turns **Show Furniture Labels** off
- **THEN** the furnishing geometry is still drawn, as it is today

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
