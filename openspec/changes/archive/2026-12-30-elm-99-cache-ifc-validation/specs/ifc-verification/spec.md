# Spec Delta

## ADDED Requirements

### Requirement: Validation results are cached by content

`build` SHALL record each IfcOpenShell result that has no ERROR under the output folder, in
`.validate-cache/`, keyed by a hash of the IFC's bytes and of the validator's files (see "Changed
validator"). An IFC whose key has a record SHALL NOT be revalidated: its findings
SHALL be replayed from the record and its `valid` line SHALL end `(ifcopenshell.validate, cached)`.
A result with an ERROR SHALL never be recorded. The geometry round-trip SHALL run on every build.

#### Scenario: Unchanged IFC

- **WHEN** a model is built twice and its IFC is byte for byte the same
- **THEN** the second build does not run the validator for it, and prints `0 errors, 0 warnings (ifcopenshell.validate, cached)`

#### Scenario: Changed IFC

- **WHEN** a model is changed so its IFC's bytes differ, and it is built again
- **THEN** the validator runs on the new IFC

#### Scenario: Changed validator

- **WHEN** `validator/validate.py`, its lock file `validator/validate.py.lock`, or `src/backend/ifc/validate.ts` (the bridge that reads its lines) changes
- **THEN** no earlier record is used, and every IFC is validated again

#### Scenario: A failure is not cached

- **WHEN** the validator reports an ERROR for an IFC, or crashes, and the same IFC is built again
- **THEN** the validator runs again and the ERROR is reported again

#### Scenario: Round-trip on a cached IFC

- **WHEN** an IFC's validation comes from the cache
- **THEN** the geometry round-trip still runs and reports its own line

### Requirement: A result is recorded only for the bytes the validator checked

The validator SHALL report the SHA-256 of the bytes it validated, on each file's summary line, and
SHALL validate a copy of the bytes it hashed. The build SHALL record a result only when that digest
equals the hash of the IFC bytes the record's key was made from. A file the validator could not read
has no digest and SHALL NOT be recorded.

#### Scenario: The file changes between hashing and validation

- **WHEN** another build replaces an IFC on disk after this build hashed its bytes and before the validator read it
- **THEN** the validator reports the digest of the bytes it read, which differs, and no record is made

#### Scenario: A validator that reports no digest

- **WHEN** a result comes back with no `sha256`
- **THEN** it is not recorded, and the next build validates the IFC again

### Requirement: Validation without the cache

`--no-validate-cache`, or the environment variable `ELMSTEAD_NO_VALIDATE_CACHE` set to `1`, SHALL
validate every IFC and SHALL neither read nor write the cache. CI SHALL set the variable.

#### Scenario: Flag given

- **WHEN** `npm run build models/elmstead -- --no-validate-cache` is run after a build that filled the cache
- **THEN** every IFC is validated, and no `valid` line says `cached`

#### Scenario: CI

- **WHEN** the CI workflow runs the tests
- **THEN** it sets `ELMSTEAD_NO_VALIDATE_CACHE=1`

### Requirement: The validator checks several files per run

`validator/validate.py` SHALL accept one or more IFC paths and validate each in turn in one process.
Every line it prints SHALL name the file it is about, and each file SHALL end with its own summary
line. A file whose validation throws SHALL be reported as an ERROR against that file, and the rest
SHALL still be validated. A file with no summary SHALL be reported as a validator crash.

#### Scenario: Two files, one broken

- **WHEN** the validator is given a valid IFC and one with a where-rule failure
- **THEN** the valid one is reported with 0 errors and the broken one with its ERROR, each against its own file

#### Scenario: One file alone and in a run

- **WHEN** the same IFC is validated alone and as the second file of a run
- **THEN** both report the same findings and counts

### Requirement: A build keeps its validators running

A build SHALL validate its IFCs with long-lived validators (`validate.py --stdin`, one path per line,
each answered as soon as it is validated), at most four at once, rather than starting the validator
for each IFC. A validator that dies SHALL have the file it was on reported as a crash, and the
files queued behind it SHALL be sent to a new validator, so a crash fails only the file it happened
on. The CLI SHALL exit when its work is done.

#### Scenario: Sixteen IFCs

- **WHEN** a build writes sixteen IFCs, none of them cached
- **THEN** at most four validators are started, and each file is reported as it would be alone

#### Scenario: Validator dies

- **WHEN** a validator exits while a file is waiting on it
- **THEN** that file is reported as `validator crashed` with the last lines of the validator's stderr, and is not cached

#### Scenario: Files queued behind a crash

- **WHEN** a validator dies on one file while other files are queued behind it
- **THEN** the queued files are validated by a new validator and reported as they would be alone
