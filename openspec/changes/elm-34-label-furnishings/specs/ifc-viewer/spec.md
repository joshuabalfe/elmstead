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

### Requirement: Furnishing labels follow the room labels' switch

Furnishing labels SHALL be drawn for the topmost shown storey only, as room labels are. They SHALL
be on and off with the **Show Labels** switch and `?labels=0|1`, and off in snapshots unless
`?labels=1` asks for them, as for room labels.

#### Scenario: Labels off

- **WHEN** the viewer is opened with `?labels=0`
- **THEN** no furnishing label is drawn, and the furnishing is still drawn

#### Scenario: Snapshot

- **WHEN** the viewer is opened with `?snapshot=1`
- **THEN** no furnishing labels are drawn

#### Scenario: Lower storey

- **WHEN** more than one storey is shown and a lower storey has a furnishing
- **THEN** that furnishing's label is not drawn
