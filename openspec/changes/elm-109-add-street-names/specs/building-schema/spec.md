# Spec Delta

## ADDED Requirements

### Requirement: Street names

A model MAY carry a top-level `streets` array. Each entry SHALL have an `id`, a non-empty `name`, `from` and `to` plan points in integer mm, an optional `bend` plan point (the run is from → bend → to), and a positive integer `width` in mm: the carriageway run where the name may be drawn and the kerb-to-kerb width. The run SHALL have a positive length. Unknown fields SHALL fail validation.

#### Scenario: A street

- **WHEN** a model has a street named `Picton Road` with `from` and `to` apart and `width` 7000
- **THEN** schema validation passes

#### Scenario: A bent street

- **WHEN** a street has a `bend` point between `from` and `to`
- **THEN** schema validation passes

#### Scenario: Zero-length run

- **WHEN** a street's `from` equals its `to`
- **THEN** schema validation fails

#### Scenario: Zero width

- **WHEN** a street's `width` is `0`
- **THEN** schema validation fails

#### Scenario: Unknown field

- **WHEN** a street has a field the schema does not define
- **THEN** schema validation fails

## MODIFIED Requirements

### Requirement: Kebab-case ids

Every project, site, building, storey, element, component and street SHALL have an id matching
`^[a-z0-9]+(-[a-z0-9]+)*$`.

#### Scenario: Upper-case id

- **WHEN** a wall's id is `Wall-North`
- **THEN** schema validation fails with a message saying ids are lower-case kebab-case

#### Scenario: Upper-case street id

- **WHEN** a street's id is `Street-Picton`
- **THEN** schema validation fails with a message saying ids are lower-case kebab-case
