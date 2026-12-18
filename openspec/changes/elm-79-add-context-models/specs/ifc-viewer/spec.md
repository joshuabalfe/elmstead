# Spec Delta

## ADDED Requirements

### Requirement: Context models in the viewer

The viewer SHALL load each context model's IFC beside the shown model and place it as its reference
says. It SHALL draw it as one pale grey material, opaque and lit, whatever the viewer style, with its
own ground left out. A context model whose IFC is not built SHALL be left out, and the status line
SHALL say which.

#### Scenario: Neighbour beside the house

- **WHEN** a model with a context model is opened
- **THEN** the context model is drawn pale grey at its placement, with no colours of its own

#### Scenario: Context not built

- **WHEN** the referenced model's IFC is not in `out/`
- **THEN** the shown model is drawn without it and the status line says the context model needs building

### Requirement: Context switch

The viewer SHALL provide a **Context** switch and `?context=0|1` that show or hide every context
model. The switch SHALL be on by default, including in snapshots, `?context=0` SHALL start it off, and
a model with no context SHALL show it disabled.

#### Scenario: Default

- **WHEN** a model with a context model is opened with no `context` parameter
- **THEN** the context model is drawn and the switch is on

#### Scenario: Context off

- **WHEN** the viewer is opened with `?context=0`
- **THEN** no context is drawn and the shown model is drawn exactly as on a model without context

### Requirement: Context belongs to no storey

A storey choice or the Roof notch SHALL NOT hide context, and the context model's own storeys SHALL
NOT appear in the storey selector. The storey section sweep SHALL clip context at the same height as
it clips the shown model.

#### Scenario: Ground floor shown alone

- **WHEN** only the ground floor is shown and its section plane rests at its resting height
- **THEN** context is drawn up to that height and cut away above it

### Requirement: Context takes no part in the measures

Framing, the view buttons, the compass, Diff and Transparency SHALL NOT include, highlight, ghost or
fade context.

#### Scenario: Diff of a revision

- **WHEN** Diff is on for a revision of a model with a context model
- **THEN** context is drawn as it is with Diff off

### Requirement: Context hover

With Ids on hover on, hovering a context model SHALL name it as "<name> (context)" and SHALL NOT name
the referenced model's own element ids. Hover SHALL pick the nearer of context and the shown model.

#### Scenario: Hovering the neighbour

- **WHEN** the pointer is over a context model named "Neighbour"
- **THEN** the hover reads "Neighbour (context)"

#### Scenario: Building in front of context

- **WHEN** the pointer is over the shown model's wall, with context behind it
- **THEN** the hover names the wall

### Requirement: Context casts shadows

With the sun on, context SHALL cast onto the shown model and the ground, and SHALL receive shadows
too, from the shown model and from itself. The sun's shadow camera SHALL cover context as well as the
shown building. Context hidden by the switch SHALL NOT cast, and context cut by the section sweep SHALL still
cast.

#### Scenario: Neighbour shades the garden

- **WHEN** the sun is low behind a context model
- **THEN** the garden and the shown model beside it are shaded by its silhouette

#### Scenario: Context off

- **WHEN** the switch is off and the sun is on
- **THEN** context casts no shadow
