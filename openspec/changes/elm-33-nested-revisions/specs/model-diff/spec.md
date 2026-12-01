# Spec Delta

## ADDED Requirements

### Requirement: A nested revision is diffed against its parent

A nested revision SHALL be diffed against its parent revision, not the base model. Its diff file
SHALL be `out/<name>.diff.json` under its full output name, and SHALL name the parent's output name
as its base. Its diff summary line SHALL use its full output name.

#### Scenario: Nested revision build

- **WHEN** `npm run build models/elmstead/revisions/rear-extension/revisions/roof-terrace.ts` succeeds
- **THEN** `out/elmstead@rear-extension@roof-terrace.diff.json` names `elmstead@rear-extension` as its base and lists only what `roof-terrace` adds, removes and changes on it

#### Scenario: Nested summary line

- **WHEN** `check` runs on a nested revision that adds 1 element to its parent
- **THEN** it prints `diff    elmstead@rear-extension@roof-terrace: 1 added, 0 changed, 0 removed`
