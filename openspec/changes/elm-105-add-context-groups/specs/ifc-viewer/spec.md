# Spec Delta

## ADDED Requirements

### Requirement: Context groups in the viewer

A model whose context has more than one group (_Context groups_) SHALL show a checkbox for each group, named
for it, beside the **Context** switch, each checked while that group is drawn. A group that is off SHALL
draw none of its context models. A model with one group, or none, SHALL show no checkboxes.

#### Scenario: Hide one group

- **WHEN** a model has the groups `Picton Road` and `Culver Park`, and the `Culver Park` checkbox is unchecked
- **THEN** the Culver Park houses and pavement are not drawn, the Picton Road ones still are, and the URL has `contextOff=culver-park`

#### Scenario: One group only

- **WHEN** a model's context entries all have the same group, or none has a group
- **THEN** the **Context** switch is shown with no checkboxes under it

### Requirement: Context groups in the URL

`?contextOff=<group identifier>[,<group identifier>…]` SHALL start the named groups off, and an identifier
the model has no group for SHALL be ignored. Every group SHALL be on by default, including in snapshots.

#### Scenario: Start with a group off

- **WHEN** the viewer is opened with `?contextOff=culver-park`
- **THEN** the `Culver Park` checkbox is unchecked, the other groups are drawn, and the **Context** switch is on

#### Scenario: Unknown group

- **WHEN** the viewer is opened with `?contextOff=nowhere`
- **THEN** every group is drawn

#### Scenario: Another model in between

- **WHEN** the viewer is opened with `?contextOff=culver-park`, a model with no group `culver-park` is shown, and then the first model again
- **THEN** `culver-park` is hidden again, and the URL still says so

### Requirement: Stale ground infill

A model whose context is in more than one group but whose IFC has the single plain ground infill piece was built before the
groups. The viewer SHALL say so in the status line, because hiding one group cannot then fill its holes alone.

#### Scenario: IFC older than the groups

- **WHEN** a model with two context groups is opened and its IFC has only the plain infill piece
- **THEN** the status line says the ground infill is out of date and the model needs building

## MODIFIED Requirements

### Requirement: Context switch

The viewer SHALL provide a **Context** switch and `?context=0|1` that show or hide every context
model. The switch SHALL be on by default, including in snapshots, `?context=0` SHALL start it off, and
a model with no context SHALL show it disabled. The switch SHALL be on while any group is drawn. Turning it
off SHALL hide every group, and turning it on while every group is hidden SHALL show every group. With
`?context=0` every group SHALL be off, whatever `contextOff` says.

#### Scenario: Default

- **WHEN** a model with a context model is opened with no `context` parameter
- **THEN** the context model is drawn and the switch is on

#### Scenario: Context off

- **WHEN** the viewer is opened with `?context=0`
- **THEN** no context is drawn and the shown model is drawn exactly as on a model without context

#### Scenario: Switch with groups

- **WHEN** a model has two groups, one is hidden, and the **Context** switch is turned off and then on
- **THEN** both groups are hidden, and then both are drawn

#### Scenario: Last group hidden

- **WHEN** the last drawn group's checkbox is unchecked
- **THEN** the **Context** switch turns off, and the URL has `context=0`

### Requirement: Context hover

With Ids on hover on, hovering a context model SHALL name it as "<name> (context)" and SHALL NOT name
the referenced model's own element ids. Hover SHALL pick the nearer of context and the shown model. Hover
SHALL NOT pick a context model that is not drawn, whether the switch or its group's checkbox hides it.

#### Scenario: Hovering the neighbour

- **WHEN** the pointer is over a context model named "Neighbour"
- **THEN** the hover reads "Neighbour (context)"

#### Scenario: Building in front of context

- **WHEN** the pointer is over the shown model's wall, with context behind it
- **THEN** the hover names the wall

#### Scenario: Hidden group

- **WHEN** the pointer is where a context model stood, and its group is unchecked
- **THEN** the hover does not name it, and names whatever drawn model is behind it, or nothing

### Requirement: Context casts shadows

With the sun on, context SHALL cast onto the shown model and the ground, and SHALL receive shadows
too, from the shown model and from itself. The sun's shadow camera SHALL cover context as well as the
shown building. Context hidden by the switch, or by its group's checkbox, SHALL NOT cast, and context cut
by the section sweep SHALL still cast.

#### Scenario: Neighbour shades the garden

- **WHEN** the sun is low behind a context model
- **THEN** the garden and the shown model beside it are shaded by its silhouette

#### Scenario: Context off

- **WHEN** the switch is off and the sun is on
- **THEN** context casts no shadow

#### Scenario: One group off

- **WHEN** the sun is low behind a context model whose group is unchecked
- **THEN** that model casts no shadow, and the other groups' models still do
