# Spec Delta

## MODIFIED Requirements

### Requirement: Context model helper

The authoring API SHALL provide `contextModel(id, name, model, { at, rotation?, elevation?, group? })`, which
builds a context reference, and `defineBuilding` SHALL accept a `context` array of them. Without `group`
the reference SHALL have none.

#### Scenario: A neighbour

- **WHEN** a model has `context: [contextModel("context-neighbour", "Neighbour", "elmstead-neighbour", { at: pt(mm(0), mm(8425)) })]`
- **THEN** the model loads, and its JSON has one context entry with `rotation` 0 and `elevation` 0

#### Scenario: A grouped neighbour

- **WHEN** a model's context entry is `contextModel("context-neighbour", "Neighbour", "elmstead-neighbour", { at: pt(mm(0), mm(8425)), group: "Picton Road" })`
- **THEN** its JSON entry has `group` "Picton Road"
