# Spec Delta

## Purpose

Lets a model show the buildings round it, such as the neighbour an end terrace is attached to, as
simple solid context that every stage draws but nothing that measures, checks, compares or edits
the building counts.

## ADDED Requirements

### Requirement: Context buildings

A model MAY carry a top-level `context` array beside `site` and `building`. Each context building
SHALL have an `id`, a `name`, an optional `note` saying where its shape came from, and arrays
`masses`, `roofs` and `dormers`, of which `masses` SHALL hold at least one. A model that omits
`context` SHALL validate, build and render exactly as before.

#### Scenario: Model without context

- **WHEN** a model omits `context`
- **THEN** schema validation passes and its JSON, IFC, plans and 3D pictures are unchanged

#### Scenario: Context building with no mass

- **WHEN** a context building has an empty `masses` array
- **THEN** schema validation fails

#### Scenario: Unknown field

- **WHEN** a context building has a field such as `walls` that the schema does not define
- **THEN** schema validation fails

### Requirement: Context mass shape

A context mass SHALL have an `id`, an optional `name`, a plan `footprint` polygon, and `base` and
`top` heights in integer mm on the storey datum (the datum storey `elevation` uses), with `top`
above `base`. Its body SHALL be the footprint extruded from `base` to `top`.

#### Scenario: A mass's body

- **WHEN** a mass has a 5 m × 8 m footprint, `base` −600 and `top` 6000
- **THEN** its body is a 5 m × 8 m × 6.6 m prism whose underside is at −600 mm on the storey datum

#### Scenario: Top not above base

- **WHEN** a mass has `top` equal to `base`
- **THEN** schema validation fails

### Requirement: Context roofs

A context building's `roofs` SHALL take the building's roof shape: planes with an outline, an eaves
line, an eaves height, a pitch and a thickness. The eaves height SHALL be on the storey datum. A
plane's body SHALL be solid from its eaves height up to its top surface over its outline, and the
plane's own slab where the outline overhangs the eaves.

#### Scenario: A gabled context roof

- **WHEN** a context roof has two planes at 35° meeting at a ridge, with eaves at 6000
- **THEN** the context building's body is closed between the masses' tops at 6000 and the ridge,
  with no hollow under the slopes

### Requirement: Context dormers

A context dormer SHALL be placed on one of its own context building's roof planes, by
`roofPlaneId`, `offsetAlongEaves`, `offsetUpSlope`, `width`, `depth`, `frontHeight` and `roof`, as a
building dormer is. It SHALL have no wall thickness, roof thickness or window. Its body SHALL be the
solid its front face, cheeks, back face at `depth` up the slope, and roof enclose above the host
plane's top surface, with the heights a building dormer's front and back have.

#### Scenario: A flat-roofed box dormer

- **WHEN** a context dormer has `roof: { kind: "shed", pitch: 0 }`
- **THEN** its body has a level top at `frontHeight` above the host plane's top surface at its
  front face, a vertical back face `depth` up the slope from the front, and sides that follow the
  host plane down to its top surface

#### Scenario: Dormer on another building's roof

- **WHEN** a context dormer's `roofPlaneId` names a roof plane of the building, or of another
  context building
- **THEN** the checks report an ERROR against the dormer that its roof plane is not on its own
  context building

### Requirement: Context ids

Every context building, mass, roof, roof plane and dormer SHALL have a kebab-case id unique across
the whole model, building and context alike. The id walk SHALL yield them after the components, as
the kinds `context building`, `context mass`, `context roof`, `context roof plane` and
`context dormer`, none of them on a storey.

#### Scenario: Context and building share an id

- **WHEN** a context mass and a wall have the same id
- **THEN** the checks report an ERROR against that id saying it is used by a wall and a context
  mass

#### Scenario: Walk order

- **WHEN** a model has storeys, components and one context building with a mass, a roof with two
  planes and a dormer
- **THEN** the id walk yields the storeys' nodes, then the components, then the context building,
  its mass, its roof, the two planes and the dormer, in that order, each with no storey

### Requirement: Context is checked like the building

The model checks SHALL apply the building's outline, roof plane and dormer checks to context
masses, roofs and dormers: footprints and outlines are simple polygons, roof eaves have a
direction, roof planes meet at shared edges, and dormers fit their plane and meet its roof.

#### Scenario: Self-intersecting footprint

- **WHEN** a context mass's footprint crosses itself
- **THEN** the checks report an ERROR against the mass that its outline is not a simple polygon

#### Scenario: Dormer off its plane

- **WHEN** a context dormer runs past the top of its host plane's outline
- **THEN** the checks report an ERROR against the dormer, as for a building dormer

### Requirement: Context does not overlap the building

A context mass SHALL NOT overlap the building's walls. Where its footprint overlaps a wall's plan
footprint by any area, on a storey whose height range overlaps the mass's, the checks SHALL report
an ERROR against the mass naming the wall. A footprint that only touches a wall's face SHALL NOT be
reported.

#### Scenario: Neighbour against the party wall

- **WHEN** a context mass's footprint shares an edge with the party wall's outer face
- **THEN** the checks report no overlap

#### Scenario: Neighbour drawn into the party wall

- **WHEN** a context mass's footprint runs 100 mm into the party wall
- **THEN** the checks report an ERROR against the mass that it overlaps that wall

### Requirement: Context stays out of the building's measures

Context SHALL NOT change the building's plan extent, the ground's extent, any storey's top, the
building's highest point, the viewer's camera framing or its view buttons. A storey choice SHALL
NOT hide context.

#### Scenario: Framing with and without context

- **WHEN** a model is framed with a context building and the same model without it
- **THEN** the framing and the ground's extent are identical

### Requirement: Revisions inherit context

A revision SHALL carry its base's context unchanged. An edit that names a context id SHALL fail
loudly, saying context is not edited by revisions.

#### Scenario: A revision of a model with context

- **WHEN** a revision of a model with a context building builds
- **THEN** its JSON carries the same `context` as its base

#### Scenario: A revision removes a context mass

- **WHEN** a revision's `remove` names a context mass's id
- **THEN** the revision fails with an error naming that id and saying context is not edited by
  revisions

### Requirement: The diff does not compare context

The diff SHALL NOT compare context. A diff file SHALL list no context id, and Diff mode SHALL draw
context exactly as it does outside Diff.

#### Scenario: Diff of a revision

- **WHEN** a revision of a model with a context building is diffed against its base
- **THEN** the diff file names no context id and its summary counts none
