# Spec Delta

## MODIFIED Requirements

### Requirement: Commands and usage

The CLI SHALL take a command and a model path, plus optional flags. `build`, `render`, `check` and
`all` SHALL be implemented. Any other command SHALL print `unknown command` and the usage line and
exit with status 2. A missing command or model path SHALL print the usage and exit with status 2.
The usage line SHALL list `--report=<file>` with the other flags.

#### Scenario: Missing model path

- **WHEN** `npm run build` is run with no model
- **THEN** the usage line is printed and the exit status is 2

#### Scenario: Unimplemented command

- **WHEN** `npm run deploy models/examples/example-cottage` is run
- **THEN** it prints `unknown command "deploy"` and exits with status 2

#### Scenario: Check command is implemented

- **WHEN** `npm run check models/examples/example-cottage` is run
- **THEN** it runs the model checks instead of printing `unknown command`

### Requirement: Check command

`check` SHALL load the model, run every model check and print the resulting issues. It SHALL write
no files, except the report file when `--report=<file>` is given. It SHALL exit with status 1 if
any ERROR was reported and 0 otherwise.

#### Scenario: Valid model

- **WHEN** `npm run check models/examples/example-cottage` is run on a valid model
- **THEN** it prints no issues, writes nothing to `out/` and exits 0

#### Scenario: Invalid model

- **WHEN** a model has an opening that does not fit its wall
- **THEN** `check` prints the ERROR against the opening and exits 1

#### Scenario: Check with a report

- **WHEN** `check` is run with `--report=<file>` on a valid model
- **THEN** it writes the report to that file and nothing to `out/`

## ADDED Requirements

### Requirement: Machine-readable report

With `--report=<file>`, `check`, `build`, `render` and `all` SHALL also write one JSON report to
that file, atomically, whatever the outcome: the command, the model path and output name, whether
it passed, every issue with its level, element id and message, and the constraints result. Printed
output and exit status SHALL be unchanged.

#### Scenario: Passing build

- **WHEN** `build` is run with `--report=<file>` on a valid model
- **THEN** the report says the build passed, lists no ERROR, and the printed lines and exit status are as without the flag

#### Scenario: Model fails to load

- **WHEN** a model fails to validate and `--report=<file>` is given
- **THEN** the report says it did not pass and lists the validation issues, and the command exits 1

#### Scenario: Unexpected failure

- **WHEN** a command throws part way and `--report=<file>` is given
- **THEN** the report is still written, with the ERROR the command printed

### Requirement: Constraints in the report

When a model has a constraints file, the report SHALL name it, give how many constraints were met
out of how many, and list each constraint checked with its id, its definition as written and
whether it was met. For a revision with its own constraints file it SHALL also list each base
constraint id it removed or replaced.

#### Scenario: Base model

- **WHEN** `check` is run with `--report=<file>` on a model with 12 constraints, all met
- **THEN** the report gives 12 of 12 met and lists 12 constraints by id with their definitions

#### Scenario: Revision edits

- **WHEN** a revision's constraints file removes `living-width` and replaces `alcove-front`
- **THEN** the report lists `living-width` as removed and `alcove-front` as replaced

#### Scenario: No constraints file

- **WHEN** a model has no constraints file
- **THEN** the report's constraints result is empty and says there is no constraints file
