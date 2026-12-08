# pipeline-coverage Specification

## Purpose

How the test suite proves that every model in the repository passes its checks and constraints, and
that every element kind the schema has reaches every stage of the pipeline.

## Requirements

### Requirement: Every model and revision is checked

The unit tests SHALL find every model under `models/` (a folder holding an `index.ts`) and every
revision under each, at any depth, without a hand-written list. For each one they SHALL assert that it
loads, that the model checks report no issue, that its constraints, when it has a constraints file,
are all met, and that its IFC, written with web-ifc, passes the geometry round-trip.

#### Scenario: A new model is checked without a test edit

- **WHEN** a folder with an `index.ts` is added under `models/`
- **THEN** the unit tests load it, check it and round-trip its IFC with no change to any test file

#### Scenario: A new revision is checked

- **WHEN** a revision is added under a model's or a folder revision's `revisions/`
- **THEN** the unit tests check it against its base like the model itself

#### Scenario: A broken constraint fails the test

- **WHEN** an edit to a model breaks one of its constraints
- **THEN** the every-model test fails naming the model and the constraint's issue

### Requirement: Constraint counts are read from the report

The every-model test SHALL compare the number of constraints met with the total the constraint report
gives. No test SHALL hold a model's constraint count as a literal.

#### Scenario: Adding a constraint needs no test edit

- **WHEN** a constraint is added to a model's constraints file and the model meets it
- **THEN** the unit tests pass with no change to any test file

### Requirement: One-of-every-kind fixture

The tests SHALL have a fixture model with at least one element in every storey collection and every
component collection, whose id walk yields every node kind. A test SHALL fail when a node kind is
added that the fixture does not yield. Tests that claim to cover every kind SHALL use this fixture,
not a building model.

#### Scenario: A new kind without a fixture element

- **WHEN** a node kind is added to the id walk and the fixture has no element of it
- **THEN** the fixture's coverage test fails naming the missing kind

#### Scenario: The fixture passes the checks

- **WHEN** the model checks run on the fixture
- **THEN** they report no issue

### Requirement: Every kind reaches every stage

Over the every-kind fixture, a test SHALL assert that every element whose kind has a body appears in
the written IFC with geometry under its id and in the round-trip's expected volumes, and that every
element whose kind the plan draws appears in its storey's plan as a `data-id`. Which kinds the plan
draws SHALL be decided per kind in a table the compiler checks covers every kind.

#### Scenario: A stage forgets a kind

- **WHEN** the plan stops drawing furnishings
- **THEN** the cross-stage test fails naming the furnishing's id

### Requirement: Stages decide every storey collection at compile time

Each pipeline stage that lists storey collections by hand (the IFC writer, the expected volumes, the
model checks, the plan, the ground's extent, and the viewer's framing and roof ownership) SHALL say
what it does with every storey collection in a table typed over all of them, so adding a collection
fails typecheck until each stage decides. A collection a stage leaves out SHALL be marked so, with
the reason.

#### Scenario: A new storey collection

- **WHEN** a collection is added to the storey schema and the element-kind table
- **THEN** `npm run typecheck` fails in each stage's table until it names the collection

### Requirement: A stage's measures are its table

Where a stage's work is a measure of each storey collection's elements (the expected volumes, a
storey's top, the ground's plan extent, the viewer's framing and its roof parts), the entries of its
collection table SHALL be the functions the stage runs, so that an entry and what the stage does
cannot disagree.

#### Scenario: A measure is the code

- **WHEN** a storey has elements of only one collection whose extent entry gives a footprint
- **THEN** the ground's plan extent and the viewer's framing extent are the bounds of that footprint

### Requirement: The ground and the camera measure alike

The ground's plan extent, a storey's top and the viewer's camera framing SHALL take each
collection's plan footprint, top and underside from one shared table. The viewer MAY apply its own
rule on top of it (a storey's roofs count only while they are drawn), and SHALL NOT measure a
collection differently from the ground otherwise.

#### Scenario: Ground and camera agree

- **WHEN** every storey and its roofs are shown
- **THEN** the camera's plan extent equals the building's plan extent that sizes the ground, for
  every model in the repository and for the one-of-every-kind fixture

#### Scenario: A beam at the edge

- **WHEN** a beam 200 mm wide runs along a building's outermost edge
- **THEN** the ground's plan extent includes the beam's full width, as the camera's does
