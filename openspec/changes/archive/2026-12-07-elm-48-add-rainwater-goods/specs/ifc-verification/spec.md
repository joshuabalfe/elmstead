# Spec Delta

## ADDED Requirements

### Requirement: Gutter volume

The round-trip SHALL expect a gutter's mesh volume to be its section area × its 3D run length, using
the shared gutter geometry, and SHALL compare the gutter as one element. The section area SHALL be
`width × depth − (width − 2 × thickness) × (depth − thickness)`.

#### Scenario: Level gutter volume

- **WHEN** a level gutter 6000 mm long, 120 mm wide and 100 mm deep with a 3 mm wall is round-tripped
- **THEN** the round-trip expects 6000 × (120 × 100 − 114 × 97) mm³

#### Scenario: Gutter with a fall

- **WHEN** a gutter 6000 mm long in plan falls 50 mm from `startBase` to `endBase`
- **THEN** the round-trip expects its 3D length √(6000² + 50²) × its section area, not its plan length

#### Scenario: Wrong wall thickness

- **WHEN** the writer makes a gutter's wall 1 mm thicker than the model says
- **THEN** the gutter's mesh volume is larger and the round-trip reports it

### Requirement: Downpipe volume

The round-trip SHALL expect a downpipe's mesh volume to be that of its hollow circle section × its
length (`top − bottom`), and SHALL compare the downpipe as one element. The expected volume SHALL
allow for the polygon that the mesh makes of a circle, so a correct downpipe passes and one that is
too long, too wide or too thick fails.

#### Scenario: Downpipe volume

- **WHEN** a downpipe 4800 mm long, 68 mm across with a 2 mm wall is round-tripped
- **THEN** the round-trip expects `π(34² − 32²) × 4800` mm³ within its stated tolerance

#### Scenario: Wrong length

- **WHEN** the writer extrudes a downpipe 100 mm longer than the model says
- **THEN** the round-trip reports the volume difference
