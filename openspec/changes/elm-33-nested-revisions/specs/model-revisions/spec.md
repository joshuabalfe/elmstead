# Spec Delta

## MODIFIED Requirements

### Requirement: Revisions live beside their model

A folder model's revisions SHALL live in its `revisions/` folder. A revision SHALL be either a file
`revisions/<revision>.ts` or a folder `revisions/<revision>/` with an `index.ts`, and SHALL
default-export a `BuildingModel`. A folder revision SHALL be free to contain any structure of files
and folders beneath its `index.ts`, except its own `revisions/` folder (see Nested revisions).
The revision's name SHALL be its file or folder name, in kebab-case. A single-file model SHALL have
no revisions.

#### Scenario: Single-file revision

- **WHEN** `models/elmstead/revisions/rear-extension.ts` exists
- **THEN** `rear-extension` is a revision of `elmstead`

#### Scenario: Folder revision

- **WHEN** `models/elmstead/revisions/rear-extension/index.ts` exists, importing modules from `ground/` and `first/` beneath it
- **THEN** `rear-extension` is a revision of `elmstead`, and the modules beneath it are not revisions themselves

#### Scenario: Nested base folder

- **WHEN** `models/examples/example-cottage/revisions/porch.ts` exists
- **THEN** `porch` is a revision of `example-cottage`

#### Scenario: Name not kebab-case

- **WHEN** a command is given `models/elmstead/revisions/Rear_Extension.ts`
- **THEN** it reports an ERROR that the revision name must be kebab-case and writes nothing

### Requirement: Revisions inherit the base's constraints

A revision without its own constraints file SHALL be checked against every constraint of its
nearest ancestor with a constraints file, exactly as that ancestor is: its parent revision, then
that one's parent, up to the base model. When an inherited constraint is unmet or cannot be
measured on the revision, the ERROR SHALL say that the revision's constraints file can remove or
replace it.

#### Scenario: Untouched building

- **WHEN** a revision without a constraints file leaves every measured element alone
- **THEN** every base constraint is checked on the revision and met

#### Scenario: Broken by the revision

- **WHEN** a revision without a constraints file removes `wall-rear-kitchen`, which a base constraint measures
- **THEN** the command reports an ERROR against that constraint, naming the missing wall and the revision constraints file that could remove it, and writes nothing

#### Scenario: Parent's constraints

- **WHEN** a nested revision has no constraints file and its parent revision has one
- **THEN** the nested revision is checked against its parent's constraints, and the summary line names the parent's constraints file

#### Scenario: No constraints file in between

- **WHEN** neither a nested revision nor its parent has a constraints file
- **THEN** the nested revision is checked against the base model's constraints

### Requirement: Revision constraints file

A revision's constraints file SHALL be `revisions/<revision>.constraints.ts` for a file revision, or
`constraints.ts` in a folder revision, and SHALL default-export constraint groups. When the file
exists, its groups SHALL be the revision's constraints in place of its base's. They SHALL NOT be
checked on the base or on other revisions, except on the revision's nested revisions that inherit
them.

#### Scenario: Folder revision constraints

- **WHEN** `models/elmstead/revisions/rear-extension/constraints.ts` exists
- **THEN** building that revision checks its groups and not `models/elmstead/constraints.ts` directly

#### Scenario: Base unaffected

- **WHEN** the base model is built
- **THEN** no revision's constraints file is read

#### Scenario: Nested revision constraints

- **WHEN** `models/elmstead/revisions/rear-extension/revisions/roof-terrace.constraints.ts` exists
- **THEN** building `roof-terrace` checks its groups and not `rear-extension`'s directly, and building `rear-extension` does not read it

## ADDED Requirements

### Requirement: Nested revisions

A folder revision's `revisions/` folder SHALL hold its nested revisions, laid out and named as a
model's revisions are. The folder revision SHALL be their parent. Nesting SHALL work at any depth.
A file revision SHALL have no nested revisions.

#### Scenario: Revision of a folder revision

- **WHEN** `models/elmstead/revisions/rear-extension/revisions/roof-terrace.ts` exists
- **THEN** `roof-terrace` is a nested revision whose parent is the `rear-extension` revision of `elmstead`

#### Scenario: Nested folder revision

- **WHEN** `models/elmstead/revisions/rear-extension/revisions/roof-terrace/index.ts` exists
- **THEN** `roof-terrace` is a nested revision of `rear-extension`, and may itself have nested revisions

#### Scenario: Helpers beside a nested revision

- **WHEN** `models/elmstead/revisions/rear-extension/revisions/shared/` holds helpers and no `index.ts`
- **THEN** it is not a revision, as a helper folder under a model's `revisions/` is not

### Requirement: Nested revision output names

A nested revision SHALL be built, checked and rendered by giving its path to a command, as a
revision is. Its outputs SHALL be named by its model and every revision from the top down, joined by
`@`. Every revision name in that path SHALL be kebab-case. Building a revision SHALL NOT change its
parent's outputs, nor the parent's its nested revisions' outputs.

#### Scenario: Building a nested revision

- **WHEN** `npm run build models/elmstead/revisions/rear-extension/revisions/roof-terrace.ts` is run on a valid nested revision
- **THEN** it writes `out/elmstead@rear-extension@roof-terrace.building.json` and `out/elmstead@rear-extension@roof-terrace.ifc`, and leaves `out/elmstead@rear-extension.*` untouched

#### Scenario: Parent unaffected

- **WHEN** `npm run build models/elmstead/revisions/rear-extension` is run on a folder revision that has nested revisions
- **THEN** it writes `out/elmstead@rear-extension.building.json` and `out/elmstead@rear-extension.ifc` only

#### Scenario: Parent name not kebab-case

- **WHEN** a command is given `models/elmstead/revisions/Rear_Extension/revisions/roof-terrace.ts`
- **THEN** it reports an ERROR that the revision name `Rear_Extension` must be kebab-case and writes nothing

### Requirement: A nested revision's base is its parent

For a nested revision, "its base" in every revision requirement SHALL mean its parent revision.
Loading it SHALL load and validate its parent as its base, and the parent's own base in turn. When
an ancestor fails to load, the command SHALL report that ancestor's issues and an ERROR that the
revision's base did not validate, and SHALL write nothing.

#### Scenario: Storeys kept from the parent

- **WHEN** a nested revision's default export has a storey its parent does not
- **THEN** the command reports an ERROR naming that storey and writes nothing

#### Scenario: Edits on the parent

- **WHEN** a nested file revision imports its parent from `../index.js`, or a nested folder revision from `../../index.js`, and removes an element the parent added
- **THEN** the nested revision builds without that element, and the parent still has it

#### Scenario: Parent changes under it

- **WHEN** a nested revision replaces an element its parent added, and the parent then stops adding it
- **THEN** loading the nested revision fails with an ERROR naming that element's id

#### Scenario: Broken parent

- **WHEN** a nested revision's parent no longer validates
- **THEN** the command reports the parent's issues and an ERROR that the revision's base did not validate, and writes nothing
