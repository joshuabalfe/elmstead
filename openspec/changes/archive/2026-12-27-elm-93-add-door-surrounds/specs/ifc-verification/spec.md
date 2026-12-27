# Spec Delta

## ADDED Requirements

### Requirement: Surround volume

The round-trip SHALL expect a surround's mesh volume to be the sum of its band's boxes, using the
shared surround geometry: each jamb's `bandWidth` × `height` × (`proud` + the 20 mm embed), the
head's outer run × `bandWidth` × (`proud` + embed), and the bottom band's outer run × `bandWidth` ×
(`proud` + embed) when `sillHeight` is above 0. The boxes SHALL NOT overlap, so the sum is exact. It
SHALL compare the surround as one element.

#### Scenario: Door surround volume

- **WHEN** a surround 1000 mm wide and 2600 mm high from the floor, 200 mm band and 20 mm proud, is
  round-tripped
- **THEN** the round-trip expects 2 × 200 × 2600 × 40 + 1400 × 200 × 40 mm³

#### Scenario: Window surround volume

- **WHEN** a surround with a positive `sillHeight` is round-tripped
- **THEN** the expected volume adds the bottom band

#### Scenario: Wrong proud

- **WHEN** the writer makes a surround stand 10 mm less proud than the model says
- **THEN** the surround's mesh volume is smaller and the round-trip reports it

#### Scenario: Wrong band width

- **WHEN** the writer makes a surround's band 50 mm narrower than the model says
- **THEN** the surround's mesh volume is smaller and the round-trip reports it
