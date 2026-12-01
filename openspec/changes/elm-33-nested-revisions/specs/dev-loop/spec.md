# Spec Delta

## MODIFIED Requirements

### Requirement: Constraints files map to their model

A model's `constraints.ts`, a single-file model's `<name>.constraints.ts`, a revision's `<revision>.constraints.ts` and a folder revision's `constraints.ts` SHALL rebuild that model or revision, at any depth of nesting. A constraints file SHALL NOT be treated as a model.

#### Scenario: Folder model constraints

- **WHEN** `models/elmstead/constraints.ts` changes
- **THEN** the watcher builds `models/elmstead` and re-checks its constraints

#### Scenario: Revision constraints

- **WHEN** `models/examples/example-cottage/revisions/rear-extension.constraints.ts` changes
- **THEN** the watcher builds `models/examples/example-cottage/revisions/rear-extension.ts`

#### Scenario: Single-file model constraints

- **WHEN** `models/<name>.constraints.ts` changes
- **THEN** the watcher builds `models/<name>.ts`, not a model named `<name>.constraints`

#### Scenario: Nested revision constraints

- **WHEN** `models/elmstead/revisions/rear-extension/revisions/roof-terrace.constraints.ts` changes
- **THEN** the watcher builds `models/elmstead/revisions/rear-extension/revisions/roof-terrace.ts`, not `rear-extension`

## ADDED Requirements

### Requirement: Nested revision targets

A folder revision's `revisions/` folder SHALL map changes to targets as a model's `revisions/` folder
does, at any depth, and a change there SHALL NOT rebuild the folder revision itself.

#### Scenario: Nested file revision

- **WHEN** `models/elmstead/revisions/rear-extension/revisions/roof-terrace.ts` changes
- **THEN** the watcher builds that nested revision, not `rear-extension` or `elmstead`

#### Scenario: Nested folder revision helper

- **WHEN** a helper inside `models/elmstead/revisions/rear-extension/revisions/roof-terrace/` changes and that folder has an `index.ts`
- **THEN** the watcher builds `roof-terrace`, not `rear-extension`

#### Scenario: Parent change does not cascade

- **WHEN** a file of `models/elmstead/revisions/rear-extension/` outside its `revisions/` folder changes while it has nested revisions
- **THEN** only `rear-extension` is rebuilt; its nested revisions rebuild only when their own files change

#### Scenario: Watching a parent revision

- **WHEN** `npm run watch models/elmstead/revisions/rear-extension` is running and a nested revision's own file under it changes
- **THEN** that nested revision is rebuilt, and `rear-extension` is not
