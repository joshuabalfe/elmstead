# Spec Delta

## ADDED Requirements

### Requirement: Beam volume

The round-trip SHALL expect a beam's mesh volume to be its 3D run length × `width` × `depth`, using
the shared beam geometry, and SHALL compare the beam as one element.

#### Scenario: Level beam volume

- **WHEN** a level beam 4000 mm long, 200 mm wide and 250 mm deep is round-tripped
- **THEN** the round-trip expects 4000 × 200 × 250 = 0.2 m³

#### Scenario: Sloped beam volume

- **WHEN** a beam rises 2000 mm over a 4000 mm plan run, with `width` 100 and `depth` 150
- **THEN** the round-trip expects its 3D length √(4000² + 2000²) × 100 × 150, not its plan length

#### Scenario: Wrong depth

- **WHEN** the writer extrudes a beam 20 mm deeper than the model says
- **THEN** the beam's mesh volume is larger and the round-trip reports it

### Requirement: Truss volumes

The round-trip SHALL expect a truss's mesh volume, summed over every part carrying its `Tag`, to be
its two top chords and its collar: each chord's 3D run × `width` × `depth`, and the collar's length
between the chord top lines at `collarTop` × `width` × `depth`. It SHALL compare the truss as one
element; the assembly has no body.

#### Scenario: Three-member truss volume

- **WHEN** a truss's summed IFC mesh volume differs from the shared geometry's volume for its value
- **THEN** build reports an ERROR against the truss saying its volume differs from the model

#### Scenario: Missing member

- **WHEN** a truss collar is written with no body
- **THEN** the truss's summed volume is short and the round-trip reports it

#### Scenario: Collar not at the stored height

- **WHEN** the writer places the collar 100 mm above `collarTop`
- **THEN** its length between the chords is shorter, the summed volume differs, and the round-trip
  reports it

#### Scenario: Shared tag

- **WHEN** a truss's three members share its `Tag`
- **THEN** the geometry map reports `COMPOUND` for that `Tag`, and its volume is their sum
