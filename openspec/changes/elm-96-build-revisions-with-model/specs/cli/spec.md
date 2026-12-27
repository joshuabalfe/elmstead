## ADDED Requirements

### Requirement: Building a model's revisions

`build` and `all` SHALL, after building a model, build each of its revisions: every file or folder
revision in the `revisions/` folder beside the model's `index.ts`, and the revisions of each folder
revision in its own `revisions/` folder, to any depth, a parent before its nested revisions and siblings
in name order. Each SHALL be built as if `build` were run on it, so it writes `out/<model>@<revision>.*`,
and it SHALL be reported on a line of its own, as a context model is. `watch` SHALL build them, as it runs `build` for the
model or revision that changed. `render` and `check` SHALL NOT build revisions, and `all` SHALL render only the model it was given. A folder under `revisions/`
without an `index.ts`, and a `<name>.constraints.ts` file, are not revisions.

#### Scenario: Building a model with revisions

- **WHEN** `npm run build models/elmstead` is run and Elmstead has the revisions `stairwell-extension`, `garage-simple` and `stairwell-extension@dining-extension`
- **THEN** it builds Elmstead, then each revision, and writes `out/elmstead@stairwell-extension.*` and `out/elmstead@stairwell-extension@dining-extension.*` among its files, and exits 0

#### Scenario: A nested revision

- **WHEN** a model's revision has a `revisions/` folder of its own
- **THEN** the nested revisions are built after the revision, named `<model>@<revision>@<nested>`

### Requirement: A failing revision, and building without revisions

A revision that fails SHALL NOT stop the others: each is built, and the run SHALL exit 1 if the model or
any revision reported an ERROR. A model that does not build SHALL build none of its revisions, and the run
SHALL say so. `--no-revisions` SHALL build the model alone. A context model built for the model SHALL NOT
build its own revisions.

#### Scenario: One revision fails

- **WHEN** one of a model's revisions breaks a constraint
- **THEN** its ERROR is printed, the other revisions are still built, and the run exits 1

#### Scenario: The model fails

- **WHEN** the model reports an ERROR when built
- **THEN** none of its revisions is built, a line says they were skipped, and the run exits 1

#### Scenario: Building a revision

- **WHEN** `npm run build` is run on a revision that has nested revisions
- **THEN** it builds the revision and its nested revisions, and not its siblings or its base

#### Scenario: Watching a model

- **WHEN** a source file of a model is saved while `npm run watch` watches it
- **THEN** the model and its revisions are built, and a save in a revision builds that revision and its nested ones

#### Scenario: Building the model alone

- **WHEN** `npm run build models/elmstead --no-revisions` is run
- **THEN** only Elmstead and its context models are built

#### Scenario: A context model with revisions

- **WHEN** a model refers to a context model that has revisions
- **THEN** the context model is built and its revisions are not
