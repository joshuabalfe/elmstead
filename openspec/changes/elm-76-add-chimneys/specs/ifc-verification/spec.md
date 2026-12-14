# Spec Delta

## ADDED Requirements

### Requirement: Chimney volume

The round-trip SHALL expect a chimney's mesh volume to be its plan run × its `thickness` ×
(`top` − `bottom`), using the shared chimney geometry, and SHALL compare the chimney as one
element.

#### Scenario: Chimney volume

- **WHEN** a chimney 1200 mm long and 600 mm thick, from −2400 mm up to 5500 mm, is round-tripped
- **THEN** the round-trip expects 1200 × 600 × 7900 mm³

#### Scenario: Wrong height

- **WHEN** the writer makes a chimney 100 mm shorter than the model says
- **THEN** the chimney's mesh volume is smaller and the round-trip reports it

#### Scenario: Wrong thickness

- **WHEN** the writer makes a chimney 50 mm thicker than the model says
- **THEN** the chimney's mesh volume is larger and the round-trip reports it
