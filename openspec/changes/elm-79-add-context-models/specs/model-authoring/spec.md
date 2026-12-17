# Spec Delta

## ADDED Requirements

### Requirement: Context model helper

The authoring API SHALL provide `contextModel(id, name, model, { at, rotation?, elevation? })`, which
builds a context reference, and `defineBuilding` SHALL accept a `context` array of them.

#### Scenario: A neighbour

- **WHEN** a model has `context: [contextModel("context-neighbour", "Neighbour", "elmstead-neighbour", { at: pt(mm(0), mm(8425)) })]`
- **THEN** the model loads, and its JSON has one context entry with `rotation` 0 and `elevation` 0
