# Spec Delta

## ADDED Requirements

### Requirement: Context groups

A context entry MAY have a `group`, a name with at least one letter or digit, such as `Picton Road`. Entries with the same group
SHALL belong together; an entry with no group SHALL belong to the group `Other`. A group's identifier SHALL
be its name in lower case with each run of characters other than letters and digits made one `-`, and the
checks SHALL report an ERROR naming both names when two different names give the same identifier. A
revision SHALL carry its base's groups unchanged.

#### Scenario: Entries in one group

- **WHEN** two context entries have `group: "Culver Park"`
- **THEN** they belong to one group with the identifier `culver-park`

#### Scenario: No group

- **WHEN** an entry omits `group`
- **THEN** it belongs to the group `Other`, with the identifier `other`, and the JSON has no `group` for it

#### Scenario: Names that clash

- **WHEN** one entry has `group: "Culver Park"` and another has `group: "culver-park"`
- **THEN** the checks report an ERROR saying both give the group identifier `culver-park`

#### Scenario: A name with no letter or digit

- **WHEN** a context entry has `group: ""`, or `group: "---"`
- **THEN** schema validation fails

## MODIFIED Requirements

### Requirement: Context models

A model MAY carry a top-level `context` array. Each entry SHALL have an `id`, a `name`, a `model`
(the output name of another model, optionally with revisions, such as `elmstead-neighbour` or
`elmstead-neighbour@lightwell`), an `at` plan point in mm, a `rotation` in degrees counter-clockwise
about that point, an optional `elevation` in mm (0 when omitted), and an optional `group` (see _Context
groups_). A model that omits `context`, or gives no entry a `group`, SHALL validate, build and render
exactly as before.

#### Scenario: Model without context

- **WHEN** a model omits `context`
- **THEN** its JSON, IFC, plans and 3D pictures are unchanged

#### Scenario: A reference

- **WHEN** a model has `context: [{ id: "context-neighbour", name: "Neighbour", model: "elmstead-neighbour", at: { x: 0, y: 8425 }, rotation: 0 }]`
- **THEN** schema validation passes, and the reference's `elevation` is 0

#### Scenario: Unknown field

- **WHEN** a context entry has a field the schema does not define
- **THEN** schema validation fails

#### Scenario: Groups change nothing but the ground's pieces

- **WHEN** a model's context entries are given groups
- **THEN** its plans and its elements are unchanged, and its IFC differs only in the ground's infill pieces (_The ground with Context off_)

### Requirement: The ground with Context off

The ground those holes cut out SHALL be written as pieces of its own, which the viewer SHALL show only
while the context that cut them is off. A model whose entries are in one group, or none, SHALL have one piece
(`ground-context-infill`). Otherwise it SHALL have one piece for each group, `ground-context-infill:<group
identifier>`, cut by that group's entries alone. The ground line, the horizon and the sun's ground SHALL
follow the holes of the groups drawn.

#### Scenario: Context off

- **WHEN** Context is switched off
- **THEN** the ground has no hole where the neighbour stood, and no ground line is drawn round it

#### Scenario: One group off

- **WHEN** a model has the groups `Picton Road` and `Culver Park`, and only `Culver Park` is hidden
- **THEN** the ground is filled where Culver Park's buildings stood, still has its holes where the Picton Road ones stand, and the ground line follows those holes only

#### Scenario: A model with no groups, or one

- **WHEN** no context entry has a group, or every entry has the same one
- **THEN** the IFC has the single piece `ground-context-infill`, and for no groups its bytes are as before
