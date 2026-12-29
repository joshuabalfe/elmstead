# Spec Delta

## ADDED Requirements

### Requirement: Context models and revisions build concurrently

After checking a model's references for cycles and missing models, `build` and `all` SHALL build the
context models it refers to concurrently, and, once the model has built, its revisions
concurrently, at most as many at once as the machine has cores. A failing one SHALL NOT stop the
others, and the exit status SHALL be what the one-at-a-time build gave.

#### Scenario: Several context models

- **WHEN** a model refers to ten context models and is built
- **THEN** their builds overlap, and the model is built only once all ten have finished

#### Scenario: A failing revision

- **WHEN** one of a model's revisions fails to build
- **THEN** the others still build, and the build exits 1

### Requirement: Concurrent output keeps its order

The lines a concurrent build prints SHALL be the lines, in the order, that building the same
models one at a time printed: each context model's or revision's lines are held back until every
one before it has printed, then printed together.

#### Scenario: A later model finishes first

- **WHEN** the second of two revisions finishes building before the first
- **THEN** the first revision's lines are printed, then the second's

#### Scenario: Same output as before

- **WHEN** `npm run build models/elmstead` is run with an empty cache
- **THEN** its stdout is the same, line for line, as the one-at-a-time build's
