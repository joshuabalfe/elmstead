# Spec Delta

## ADDED Requirements

### Requirement: Solid stair flights

A stair flight MAY set `solid`. A solid flight's `IfcStairFlight` body SHALL be filled under its treads,
straight down to the flight's base, instead of the stepped top over a tapered soffit that a flight has
without it. A flight that omits `solid` SHALL be written exactly as before, and the round-trip SHALL expect
a solid flight's volume to be its filled profile's area times its width.

#### Scenario: Solid flight

- **WHEN** a flight of three risers with a going of 10 and a riser of 5 sets `solid`
- **THEN** its side profile is the two steps down to the base, an area of 150, with no soffit

#### Scenario: Flight without the flag

- **WHEN** a flight omits `solid`
- **THEN** its profile is the stepped top over the tapered soffit it has always had
