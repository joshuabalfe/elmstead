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
