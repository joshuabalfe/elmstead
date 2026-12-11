# Spec Delta

## ADDED Requirements

### Requirement: Context presentation

The viewer SHALL draw every context building's masses, roof planes and dormers from the IFC as one
grey, see-through solid in each viewer style, lighter than the building. Only its nearest surface
SHALL show: where two context parts overlap, or one hides another, the picture SHALL be no darker,
and no inside face SHALL show through.

#### Scenario: Neighbour beside the house

- **WHEN** a model with a context building is opened in the default style
- **THEN** the context building is drawn grey and see-through, and the building's party wall is seen
  through it

#### Scenario: Overlapping parts

- **WHEN** a context dormer stands on its roof plane, and a rear-extension mass meets the main mass
- **THEN** the context building is one even tint where they overlap, with no darker band and no
  hidden face drawn

### Requirement: Context switch

The viewer SHALL provide a **Context** switch and `?context=0|1` that show or hide every context
building. The switch SHALL be on by default, including in snapshots, and `?context=0` SHALL start
it off. A model with no context buildings SHALL show the switch disabled.

#### Scenario: Default

- **WHEN** a model with a context building is opened with no `context` parameter
- **THEN** the context building is drawn and the **Context** switch is on

#### Scenario: Context off

- **WHEN** the viewer is opened with `?context=0`
- **THEN** no context geometry is drawn, and the building is drawn exactly as on a model without
  context

#### Scenario: Snapshot without context

- **WHEN** the viewer is opened with `?snapshot=1&context=0`
- **THEN** the snapshot has no context geometry

### Requirement: Context belongs to no storey

A storey choice or the Roof notch SHALL NOT hide context. The storey section sweep SHALL clip
context at the same height as it clips the building, so a storey shown alone is not covered by the
neighbour's upper floors and roof.

#### Scenario: Ground floor shown alone

- **WHEN** only the ground floor is shown and its section plane rests at its resting height
- **THEN** context is drawn up to that height and cut away above it

#### Scenario: Every storey shown

- **WHEN** every storey and its roofs are shown
- **THEN** context is drawn whole

### Requirement: Context does not take part in Diff or Transparency

Diff mode SHALL NOT highlight, outline or ghost context, and Transparency SHALL NOT fade it further.
Context SHALL be drawn the same with either on or off.

#### Scenario: Diff of a revision

- **WHEN** Diff is on for a revision of a model with a context building
- **THEN** the context building is drawn as it is with Diff off

### Requirement: Context hover

With Ids on hover on, hovering a context part SHALL name its context building and say it is
context, and SHALL NOT name the part's own id. Hover SHALL pick the nearer of context and the
building.

#### Scenario: Hovering the neighbour

- **WHEN** the pointer is over a context building named "No. 3 Picton Rd"
- **THEN** the hover reads "No. 3 Picton Rd (context)"

#### Scenario: Building in front of context

- **WHEN** the pointer is over the building's wall, with context behind it
- **THEN** the hover names the wall

### Requirement: Context casts shadows

With the sun on, context SHALL cast its full silhouette onto the building and the ground, and SHALL
NOT receive shadows. Context hidden by the **Context** switch SHALL NOT cast. Context cut away by
the section sweep SHALL still cast, as a hidden storey does.

#### Scenario: Neighbour shades the garden

- **WHEN** the sun is low behind a context building
- **THEN** the ground and the building beside it are shaded by its silhouette

#### Scenario: Context off

- **WHEN** the **Context** switch is off and the sun is on
- **THEN** context casts no shadow
