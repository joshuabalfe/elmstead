# Spec Delta

## ADDED Requirements

### Requirement: Chimney volume

The round-trip SHALL expect a chimney's mesh volume to be the sum of its parts, using the shared
chimney geometry: the body's plan run × its `thickness` × its height, plus the cap's outline × its
`thickness` when there is a cap, plus each pot's analytic cylinder. Because a pot is a solid circle
that web-ifc meshes as a fixed 40-triangle polygon at a measured fraction of the analytic area, the
round-trip SHALL scale the pots' volume by that measured fraction, and SHALL fail a pot mesh that
is not 40 triangles. It SHALL compare the chimney as one element.

#### Scenario: Chimney volume

- **WHEN** a chimney 1200 mm long and 600 mm thick, from −2400 mm up to 5500 mm, is round-tripped
- **THEN** the round-trip expects 1200 × 600 × 7900 mm³

#### Scenario: Capped chimney with pots

- **WHEN** a capped chimney with pots is round-tripped
- **THEN** the expected volume is the body plus the projecting cap plus the meshed pots

#### Scenario: Wrong height

- **WHEN** the writer makes a chimney 100 mm shorter than the model says
- **THEN** the chimney's mesh volume is smaller and the round-trip reports it

#### Scenario: Wrong thickness

- **WHEN** the writer makes a chimney 50 mm thicker than the model says
- **THEN** the chimney's mesh volume is larger and the round-trip reports it
