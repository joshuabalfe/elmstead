# context-models Specification

## Purpose

Lets a model show the buildings round it, such as the neighbour an end terrace is attached to, by
referring to other full models that are drawn beside it as grey context, and that nothing which
measures, checks, compares or edits the model counts.

## Requirements

### Requirement: Context models

A model MAY carry a top-level `context` array. Each entry SHALL have an `id`, a `name`, a `model`
(the output name of another model, optionally with revisions, such as `elmstead-neighbour` or
`elmstead-neighbour@lightwell`), an `at` plan point in mm, a `rotation` in degrees counter-clockwise
about that point, and an optional `elevation` in mm (0 when omitted). A model that omits `context`
SHALL validate, build and render exactly as before.

#### Scenario: Model without context

- **WHEN** a model omits `context`
- **THEN** its JSON, IFC, plans and 3D pictures are unchanged

#### Scenario: A reference

- **WHEN** a model has `context: [{ id: "context-neighbour", name: "Neighbour", model: "elmstead-neighbour", at: { x: 0, y: 8425 }, rotation: 0 }]`
- **THEN** schema validation passes, and the reference's `elevation` is 0

#### Scenario: Unknown field

- **WHEN** a context entry has a field the schema does not define
- **THEN** schema validation fails

### Requirement: Context placement

A context model's own origin and levels SHALL stay its own. The reference places it: its plan
point (0, 0) stands at `at`, turned by `rotation`, and its datum is `elevation` above the
referencing model's. Placement SHALL NOT alter the referenced model's JSON, IFC or plans.

#### Scenario: Offset and elevation

- **WHEN** a context model has `at` (0, 8425) and `elevation` −600
- **THEN** a point (1000, 500) of the referenced model stands at (1000, 8925) in the referencing
  model's plan, 600 mm lower

#### Scenario: Rotation

- **WHEN** a context model has `at` (0, 0) and `rotation` 90
- **THEN** its +x axis points along the referencing model's +y axis

### Requirement: Context ids

Every context entry SHALL have a kebab-case id unique across the model's ids. The id walk SHALL
yield each one after the components, as the kind `context model`, with no storey and no place. A
revision SHALL carry its base's `context` unchanged, and an edit that names a context id SHALL fail,
saying context is not edited by revisions.

#### Scenario: Context and wall share an id

- **WHEN** a context entry and a wall have the same id
- **THEN** the checks report an ERROR against that id saying it is used by a wall and a context model

#### Scenario: A revision removes a context model

- **WHEN** a revision's `remove` names a context id
- **THEN** the revision fails with an error naming that id and saying context is not edited by revisions

### Requirement: Resolving and building context models

A context model's `model` SHALL be resolved to the one model under `models/` with that output name.
`build` and `all` SHALL build each referenced model, and any it refers to, before the model that
refers to it, and SHALL fail with an ERROR naming the reference when a model cannot be found,
matches more than one folder, fails to build, or is part of a cycle of references.

#### Scenario: Referenced model built first

- **WHEN** `npm run all models/elmstead` is run and `out/elmstead-neighbour.*` is missing
- **THEN** the neighbour is built, and then Elmstead

#### Scenario: Missing model

- **WHEN** a reference names a model that is not under `models/`
- **THEN** the build fails with an ERROR against the reference saying no model has that name

#### Scenario: A cycle

- **WHEN** two models refer to each other
- **THEN** the build fails with an ERROR naming the cycle

### Requirement: Context stays out of the model's measures

A context model SHALL NOT change the referencing model's JSON elements, IFC, plan extent, overall
dimensions, camera framing, view buttons, storey tops, constraints, checks other than its own, diff
or revisions' edits. A storey choice SHALL NOT hide it.

#### Scenario: Referencing model's IFC

- **WHEN** a model with a context model is built
- **THEN** its IFC is the IFC it would have without the reference, except that its terrain element has
  the holes of _Context and the ground_

#### Scenario: Framing

- **WHEN** a model is framed with a context model and the same model without it
- **THEN** the framing is identical

### Requirement: Context and the ground

The referencing model's ground SHALL have a hole for each context model: where its building stands
and over any of its sunken areas, as for the building. A context model's own ground SHALL NOT be drawn
beside it.

#### Scenario: Lightwell

- **WHEN** a context model has a sunken area in front of its building
- **THEN** the referencing model's ground has a hole over it, and the lightwell can be seen from above

#### Scenario: Neighbour's own ground

- **WHEN** a context model is drawn beside the referencing model
- **THEN** only the referencing model's ground is drawn, with the context model's holes in it

### Requirement: The ground with Context off

The ground those holes cut out SHALL be written as a piece of its own (`ground-context-infill`), which the
viewer SHALL show only while Context is off. The ground line, the horizon and the sun's ground SHALL follow the
holes only while context is drawn.

#### Scenario: Context off

- **WHEN** Context is switched off
- **THEN** the ground has no hole where the neighbour stood, and no ground line is drawn round it

### Requirement: A fading context model may cut the ground

A context entry's `fade` MAY carry `cutGround: true`. The referencing model's ground SHALL then have a hole for that entry, and the
infill for Context off SHALL fill it, exactly as for a context entry with no `fade`. With `cutGround` false or omitted, the
ground SHALL be whole under the entry, as before.

#### Scenario: A fading house with a basement

- **WHEN** a context entry has a `fade` with `cutGround: true` and the model it names has a basement
- **THEN** the referencing model's ground has a hole where that model stands, and the infill covers it while Context is off

#### Scenario: Left out

- **WHEN** a context entry has a `fade` with no `cutGround`
- **THEN** the ground is whole under it, as it was before this field existed

#### Scenario: Not a boolean

- **WHEN** `cutGround` is anything but a boolean
- **THEN** schema validation fails
