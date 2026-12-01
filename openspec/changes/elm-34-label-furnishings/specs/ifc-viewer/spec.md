# Spec Delta

## ADDED Requirements

### Requirement: Furnishing labels in 3D

When labels are on, the viewer SHALL draw each furnishing's label (see the furnishings spec) as a
camera-facing label centred over the furnishing and just above its top, which is its storey's
elevation plus its `elevationOffset` plus its height. A wall SHALL be able to hide a label from a
camera that cannot see over it.

#### Scenario: Labels on

- **WHEN** the viewer shows a model with a sofa on its only storey, with labels on
- **THEN** a label reading `Sofa` and `2000 × 900 × 850` is drawn above the sofa

#### Scenario: Raised furnishing

- **WHEN** a shelf has `elevationOffset: 900`
- **THEN** its label sits above the shelf's raised top, not above its base

#### Scenario: Same text as the plan

- **WHEN** the viewer and the plan both show a furnishing
- **THEN** their label text is identical

### Requirement: Furnishing labels have their own switch

Furnishing labels SHALL be on and off with the **Show Furniture Labels** switch and
`?furniture=0|1`, independently of the **Show Labels** switch and `?labels=0|1`, which control room
labels, dimensions and the compass and SHALL NOT change furnishing labels. Furnishing labels SHALL be
on by default, and off in snapshots unless `?furniture=1` asks for them. They SHALL follow the room
labels' storey rule: only the topmost shown storey's furnishing labels are drawn.

#### Scenario: Default

- **WHEN** the viewer is opened with no `furniture` or `labels` override
- **THEN** furnishing labels are drawn and the **Show Furniture Labels** switch is on

#### Scenario: Furniture labels off

- **WHEN** the viewer is opened with `?furniture=0`
- **THEN** no furnishing label is drawn, the furnishing is still drawn, and room labels are unaffected

#### Scenario: Room labels off

- **WHEN** the viewer is opened with `?labels=0`
- **THEN** furnishing labels are still drawn

#### Scenario: The switches are independent

- **WHEN** the user turns **Show Furniture Labels** off, then back on, and turns **Show Labels** off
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
