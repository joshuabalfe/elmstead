# Spec Delta

## ADDED Requirements

### Requirement: Chimneys are well formed

A chimney's `start` and `end` SHALL define a plan run of more than 0 mm, and its `top` SHALL be
above its `bottom`. A chimney that fails either SHALL be an ERROR against it.

#### Scenario: Zero-length chimney

- **WHEN** a chimney's `start` and `end` are the same point
- **THEN** an ERROR against the chimney says it has no plan run

#### Scenario: Inverted chimney

- **WHEN** a chimney's `top` is below its `bottom`
- **THEN** an ERROR against the chimney says its top is below its bottom

#### Scenario: Chimney reaching below its storey

- **WHEN** a chimney's `bottom` is below its storey's floor and its `top` above it
- **THEN** no well-formedness ERROR is reported for it
