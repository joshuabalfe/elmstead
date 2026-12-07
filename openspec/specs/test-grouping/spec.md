# test-grouping Specification

## Purpose

How the test suite is partitioned into named groups, how the unit suite derives from them, and how CI runs one job per heavy group.

## Requirements

### Requirement: Test files are partitioned into named groups

The test suite SHALL define its groups once, as a table in the vitest config, and each group SHALL
be a vitest project, named for what its files need: `browser-*` for headless Chromium,
`subprocess-cli` for the CLI under `tsx`, `ifc-validation` for uv and IfcOpenShell. Every test file
SHALL belong to exactly one project: a named heavy group, or `unit`. `npm test` SHALL run every test
file exactly once.

#### Scenario: New test file

- **WHEN** a new test file is added that no group names
- **THEN** it runs in unit, and in `npm test`, without editing any list

#### Scenario: No double run

- **WHEN** `npm test` runs
- **THEN** each test file runs exactly once, across all projects

#### Scenario: Missing file

- **WHEN** a group names a test file that does not exist
- **THEN** the consistency test fails

### Requirement: Unit suite is the unit project

`npm run test:unit` SHALL run the unit project, so every named group is excluded by construction,
with no separate exclude list.

#### Scenario: Unit excludes heavy files

- **WHEN** `npm run test:unit` runs
- **THEN** no browser, uv or CLI-subprocess test file runs

#### Scenario: Unit matches the unit project

- **WHEN** the unit project's file set is compared with `test:unit`'s runs
- **THEN** they are the same files

### Requirement: CI runs one job per group

The CI matrix SHALL run one job per heavy group with `--project <name>`, and a separate `unit` job
SHALL run `npm run test:unit` whether or not the heavy groups run. A consistency test SHALL assert
that the matrix's group names equal the config's group names and that the groups partition the test
files.

#### Scenario: Group missing from the matrix

- **WHEN** a group is added to the config but not to the CI matrix
- **THEN** the consistency test fails

#### Scenario: Matrix names an unknown group

- **WHEN** the CI matrix names a group the config does not define
- **THEN** the consistency test fails

### Requirement: A changed-files run selects groups from the diff

`npm run test:changed` SHALL take the files changed since the branch left `main`, whether committed,
uncommitted or untracked, and run the `unit` project plus only the heavy groups those files can affect,
in one vitest run. Git-ignored files are not counted. The groups SHALL be those of the config.

#### Scenario: Viewer-only change

- **WHEN** the only changed file is under `src/frontend/`
- **THEN** the run covers `unit`, every `browser-*` group and `ifc-validation`, and not `subprocess-cli`

#### Scenario: Changed test file

- **WHEN** the only changed file is a test file named by a group
- **THEN** the run covers `unit` and that group

#### Scenario: No change

- **WHEN** git succeeds and lists no changed file
- **THEN** the run covers `unit` alone

#### Scenario: Empty diff on an old base

- **WHEN** the base is an ancestor of or equal to `HEAD` and no file changed
- **THEN** the summary says the diff is empty and names the base commit

### Requirement: Documentation changes select no group by themselves

Files under `docs/`, `openspec/` and `.agents/`, and Markdown files in the repository root, SHALL be the
no-effect list. A no-effect file SHALL select no group by itself, but a heavy test that names it by path
SHALL still select that test's group. A Markdown file elsewhere SHALL not be on the list.

#### Scenario: Documentation-only change

- **WHEN** every changed file is on the no-effect list and no heavy test names any of them
- **THEN** the run covers `unit` alone

#### Scenario: Documentation read by a heavy test

- **WHEN** a changed no-effect file is named by path in a heavy group's test
- **THEN** that group is selected

#### Scenario: Markdown elsewhere

- **WHEN** a changed Markdown file is under `src/`
- **THEN** it is not on the no-effect list

### Requirement: Dependencies the import graph cannot see are selected

A heavy group SHALL be selected when a changed file reaches it by an import of one of its tests, directly
or through a support file; by a test or support file that names the file's path, or a directory
above it of two or more segments, as a string literal other than an import specifier; or by a path rule. The
rules SHALL cover the viewer served to the browser tests, the CLI run in a subprocess, the validator
run by the IFC tests, and every directory a test reads without naming it.

#### Scenario: Imported file

- **WHEN** a changed file is imported by a test in `ifc-validation`
- **THEN** `ifc-validation` is selected

#### Scenario: File read by path

- **WHEN** a changed file is in a directory that a test names as a string literal
- **THEN** the group holding that test is selected

#### Scenario: Import specifier is not a path read

- **WHEN** a changed file is only named in a test's `import` specifier and no import chain reaches the test's group
- **THEN** the string-reference route does not select that group

#### Scenario: Subprocess dependency

- **WHEN** a changed file is under `src/backend/`
- **THEN** `subprocess-cli` is selected

### Requirement: An unclassified change runs everything

A changed file that no rule, import or string reference classifies and that is not on the no-effect list
SHALL select every group, as SHALL a deleted or renamed-away path with no rule or reference hit, a path
outside the repository, a base that is not a commit, and any git failure or unparseable git output. The
command SHALL never select fewer groups because it could not decide, and SHALL say why it selected all.

#### Scenario: Unknown path

- **WHEN** a changed file matches no rule, no import and no string reference
- **THEN** the run covers `unit` and every heavy group

#### Scenario: Deleted file

- **WHEN** a file that a test imported is deleted and no rule matches its path
- **THEN** the run covers `unit` and every heavy group

#### Scenario: Rename

- **WHEN** a model directory is renamed
- **THEN** both the old and the new path are classified

#### Scenario: Base unavailable

- **WHEN** the base ref cannot be resolved, for example in a shallow clone
- **THEN** the run covers `unit` and every heavy group, and says why

#### Scenario: Hostile base

- **WHEN** `--base` is `--output=/tmp/x` or `a;b`
- **THEN** the run covers `unit` and every heavy group, and no file is written and no command run

#### Scenario: Git failure

- **WHEN** git exits non-zero or prints output that cannot be parsed
- **THEN** the run covers `unit` and every heavy group, and says why, and does not treat it as no change

#### Scenario: A route fails

- **WHEN** the import-graph lookup or the reading of the tests fails
- **THEN** the run covers `unit` and every heavy group, and says why, and does not crash

#### Scenario: Dependency of a subprocess

- **WHEN** a changed file is a module that a script run in a subprocess by a heavy test imports
- **THEN** that test's group is selected, even if only unit tests import the module

#### Scenario: Configuration change

- **WHEN** `package.json`, `package-lock.json`, `vitest.config.ts`, `tsconfig.json` or a file under `.github/` changes
- **THEN** the run covers `unit` and every heavy group

### Requirement: The selection can be inspected without running

`npm run test:changed -- --dry-run` SHALL print the base commit, the changed files, the groups selected
and the route that selected each, and SHALL run no test. A real run SHALL print the same summary before
it starts.

#### Scenario: Dry run

- **WHEN** `npm run test:changed -- --dry-run` runs with a changed file under `src/frontend/`
- **THEN** it names the groups with the rule that chose each and starts no test process

### Requirement: The command reports the test result

`npm run test:changed` SHALL exit with vitest's exit status. It SHALL exit non-zero with a message when
vitest cannot be started or a selected project does not exist.

#### Scenario: A test fails

- **WHEN** a selected test fails
- **THEN** the command exits non-zero

#### Scenario: Stopped by a signal

- **WHEN** vitest is killed by a signal
- **THEN** the command exits non-zero and names the signal, and does not say vitest could not start

#### Scenario: Unknown project

- **WHEN** a selected group is not a project of the config
- **THEN** the command exits non-zero with a message naming it

### Requirement: The path rules are checked against the config

A consistency test SHALL fail when a path rule names a group the config does not define, matches no
tracked file, or when a heavy group is selected by no rule. A `browser-*` wildcard counts for the groups
whose names begin `browser-`.

#### Scenario: Rule names a missing group

- **WHEN** a path rule names a group that is not in the config
- **THEN** the consistency test fails

#### Scenario: Rule matches nothing

- **WHEN** a path rule's pattern matches no tracked file
- **THEN** the consistency test fails

#### Scenario: Group no rule reaches

- **WHEN** a heavy group is added to the config and no rule names it or its prefix
- **THEN** the consistency test fails

#### Scenario: No-effect list drift

- **WHEN** the no-effect list matches a path that the CI `scope` job's pattern does not treat as documentation
- **THEN** the consistency test fails
