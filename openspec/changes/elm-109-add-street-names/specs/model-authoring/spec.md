# Spec Delta

## ADDED Requirements

### Requirement: Street helper

The authoring API SHALL provide `street(id, name, from, to, width, bend?)`, which builds a street entry, and `defineBuilding` SHALL accept a `streets` array of them. Without `bend` the entry SHALL have none.

#### Scenario: A street

- **WHEN** a model has `streets: [street("street-picton-road", "Picton Road", pt(mm(-5700), mm(0)), pt(mm(-5700), mm(8425)), mm(7000))]`
- **THEN** the model loads, its JSON has one street with that name, run and width, and it has no other fields set

#### Scenario: A bent street

- **WHEN** the helper is called with a sixth `bend` point
- **THEN** the street entry has that `bend`
