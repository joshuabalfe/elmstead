# Spec Delta

## ADDED Requirements

### Requirement: Furnishing labels in 3D

When labels are on, the viewer SHALL draw each furnishing's label (see the furnishings spec) as a
camera-facing label just above the top of the furnishing, at its centre. It SHALL draw them for the
topmost shown storey only, as for room labels. They SHALL be on and off with the **Show Labels**
switch and `?labels=0|1`, and off in snapshots. A wall or an upper storey SHALL be able to hide
a label, as it does a room label.

#### Scenario: Labels on

- **WHEN** the viewer shows a model with a sofa on its only storey, with labels on
- **THEN** a label reading `Sofa` and `2000 × 900 × 850` is drawn above the sofa

#### Scenario: Labels off

- **WHEN** the viewer is opened with `?labels=0`
- **THEN** no furnishing label is drawn, and the furnishing is still drawn

#### Scenario: Snapshot

- **WHEN** the viewer is opened with `?snapshot=1`
- **THEN** no furnishing labels are drawn

#### Scenario: Lower storey

- **WHEN** more than one storey is shown and a lower storey has a furnishing
- **THEN** that furnishing's label is not drawn

#### Scenario: Same text as the plan

- **WHEN** the viewer and the plan both show a furnishing
- **THEN** their label text is identical

#### Scenario: Turning the camera

- **WHEN** the camera orbits a furnishing with a label
- **THEN** the label turns so its text still reads left to right
