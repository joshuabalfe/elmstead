# Spec Delta

## MODIFIED Requirements

### Requirement: Railing shape

A railing SHALL have an id, an optional name, `start` and `end` points, a positive `height`, and
optional non-negative `startBase` and `endBase` offsets from the storey floor. It SHALL be a
straight run from `start` to `end`, and `height` SHALL be the height of the top of the rail above
the walking surface. A railing SHALL NOT store any other elevation. It SHALL have an optional
`mounting` of `free-standing` (the default when omitted) or `wall`; a wall-mounted railing SHALL
have no posts.

#### Scenario: Negative base

- **WHEN** a railing's `startBase` is `-100`
- **THEN** schema validation fails

#### Scenario: Zero height

- **WHEN** a railing's `height` is `0`
- **THEN** schema validation fails

#### Scenario: Wall-mounted railing

- **WHEN** a railing has `mounting: "wall"`
- **THEN** schema validation passes and its derived geometry has no posts

#### Scenario: Omitted mounting

- **WHEN** a railing omits `mounting`
- **THEN** schema validation passes and its mounting is `free-standing`

#### Scenario: Unknown mounting

- **WHEN** a railing's `mounting` is `"bolted"`
- **THEN** schema validation fails
