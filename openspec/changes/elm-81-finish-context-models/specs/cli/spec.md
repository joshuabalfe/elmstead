# Spec Delta

## MODIFIED Requirements

### Requirement: Building referenced models

`build` and `all` SHALL build every context model a model refers to, and the models those refer to,
before building the model, reporting each as it is built. `watch` SHALL rebuild a model when a model it
refers to changes.

#### Scenario: Building a model with context

- **WHEN** `npm run all models/elmstead` is run and Elmstead refers to `elmstead-neighbour`
- **THEN** the neighbour is built and rendered first, then Elmstead, and the output names both

#### Scenario: A cycle

- **WHEN** two models refer to each other and one is built
- **THEN** the CLI reports the cycle as an ERROR naming both, and builds neither

#### Scenario: Watching a neighbour

- **WHEN** a file of a referenced model changes while `watch` runs on the model that refers to it
- **THEN** the referenced model and then the referring model are rebuilt
