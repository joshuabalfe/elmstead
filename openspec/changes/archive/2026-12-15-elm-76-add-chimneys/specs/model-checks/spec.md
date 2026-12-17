# Spec Delta

## ADDED Requirements

### Requirement: Chimneys are well formed

A chimney's `start` and `end` SHALL define a plan run of more than 0 mm, and its `top` SHALL be
above its `bottom`. A cap SHALL be shallower than the stack's height, and its pots SHALL fit along
the run. A chimney that fails any of these SHALL be an ERROR against it.

#### Scenario: Zero-length chimney

- **WHEN** a chimney's `start` and `end` are the same point
- **THEN** an ERROR against the chimney says it has no plan run

#### Scenario: Inverted chimney

- **WHEN** a chimney's `top` is below its `bottom`
- **THEN** an ERROR against the chimney says its top is below its bottom

#### Scenario: Cap as deep as the stack

- **WHEN** a chimney's `cap.thickness` is at least its `top` − `bottom`
- **THEN** an ERROR against the chimney says the cap leaves no body below it

#### Scenario: Pots wider than the run

- **WHEN** a chimney's pots, at their `count` × `diameter`, do not fit along its run
- **THEN** an ERROR against the chimney says the pots do not fit

#### Scenario: Chimney reaching below its storey

- **WHEN** a chimney's `bottom` is below its storey's floor and its `top` above it
- **THEN** no well-formedness ERROR is reported for it
