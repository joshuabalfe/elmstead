## ADDED Requirements

### Requirement: A changed-files run selects groups from the diff

`npm run test:changed` SHALL take the files changed since the branch left `main`, whether committed,
uncommitted or untracked, and run the `unit` project plus only the heavy groups those files can affect.
It SHALL use the groups of the config, so a group added there is selectable with no second list of
group names beyond the path rules.

#### Scenario: Viewer-only change

- **WHEN** the only changed file is under `src/frontend/`
- **THEN** the run covers `unit` and every `browser-*` group, and not `subprocess-cli` or `ifc-validation`

#### Scenario: Documentation-only change

- **WHEN** every changed file is under `docs/`, `openspec/` or `.agents/`, or is a Markdown file
- **THEN** the run covers `unit` alone

#### Scenario: Changed test file

- **WHEN** the only changed file is a test file named by a group
- **THEN** the run covers `unit` and that group

#### Scenario: No change

- **WHEN** the branch has no changed files
- **THEN** the run covers `unit` alone

### Requirement: Dependencies the import graph cannot see are selected

A heavy group SHALL be selected when a changed file reaches it by any of three routes: a test of the
group imports it, directly or through a support file; a test of the group names its path, or the path of
its directory, as a string; or a path rule maps it to the group. The rules SHALL cover what the first
two cannot, namely the viewer served to the browser tests, the CLI run in a subprocess, and the
validator run by the IFC tests.

#### Scenario: Imported file

- **WHEN** a changed file is imported by a test in `ifc-validation`
- **THEN** `ifc-validation` is selected

#### Scenario: File read by path

- **WHEN** a changed file is under a model directory that a test names by path
- **THEN** the groups holding those tests are selected

#### Scenario: Subprocess dependency

- **WHEN** a changed file is under `src/backend/`
- **THEN** `subprocess-cli` is selected

### Requirement: An unclassified change runs everything

A changed file that no route classifies and that is not on the no-effect list SHALL select every group,
as SHALL a base that cannot be resolved. The command SHALL never select fewer groups because it could
not decide.

#### Scenario: Unknown path

- **WHEN** a changed file matches no rule, no import and no string reference
- **THEN** the run covers `unit` and every heavy group

#### Scenario: Base unavailable

- **WHEN** the base ref cannot be resolved, for example in a shallow clone
- **THEN** the run covers `unit` and every heavy group, and says why

#### Scenario: Configuration change

- **WHEN** `package.json`, `package-lock.json`, `vitest.config.ts`, `tsconfig.json` or a file under `.github/` changes
- **THEN** the run covers `unit` and every heavy group

### Requirement: The selection can be inspected without running

`npm run test:changed -- --dry-run` SHALL print the changed files, the groups selected and the route
that selected each, and SHALL run no test. A real run SHALL print the same summary before it starts.

#### Scenario: Dry run

- **WHEN** `npm run test:changed -- --dry-run` runs with a changed file under `src/frontend/`
- **THEN** it names the `browser-*` groups with the rule that chose them and runs no test

### Requirement: The path rules are checked against the config

A consistency test SHALL fail when a path rule names a group the config does not define, or matches no
file in the repository.

#### Scenario: Rule names a missing group

- **WHEN** a path rule names a group that is not in the config
- **THEN** the consistency test fails

#### Scenario: Rule matches nothing

- **WHEN** a path rule's pattern matches no file in the repository
- **THEN** the consistency test fails
