# Spec Delta

## MODIFIED Requirements

### Requirement: Stairs join two storeys

Each stair's `toStoreyId` SHALL name a storey at the next elevation above its own: the lowest
elevation that is still higher than the containing storey's. Where several storeys share that
elevation, any of them SHALL be accepted. A missing, self-referencing, lower or skipped target SHALL
be an ERROR against the stair. Requiring the next level up keeps the derived riser height tied to
one storey's rise, which no other check bounds.

#### Scenario: Unknown target storey

- **WHEN** a stair names a `toStoreyId` that is not in the model
- **THEN** the checks report an ERROR against the stair

#### Scenario: Target is the same storey

- **WHEN** a stair's `toStoreyId` is its containing storey
- **THEN** the checks report an ERROR against the stair

#### Scenario: Target is below

- **WHEN** a stair's target storey has a lower elevation than its containing storey
- **THEN** the checks report an ERROR against the stair

#### Scenario: Target skips a storey

- **WHEN** a stair on the ground storey names the second storey and a first storey lies between them
- **THEN** the checks report an ERROR against the stair

#### Scenario: Two storeys share the next level

- **WHEN** a stair's containing storey has two storeys at the same next elevation above it, and the stair names either one
- **THEN** the checks report no error for the target

### Requirement: Stair segments alternate

A stair SHALL start with a flight or a winder and SHALL have no two adjacent landings. A winder
SHALL be the first or the last segment, or both; a winder that is neither SHALL be an ERROR. A first
winder SHALL be followed by a flight, and a last winder SHALL be preceded by a flight. A stair SHALL
end with a flight, a winder, or with a top landing one riser below the storey it climbs to. Each
flight SHALL have a non-zero plan run. A violation SHALL be an ERROR against the stair. The schema
already rejects a flight or winder with fewer than two risers, so the checks do not repeat that rule.

#### Scenario: Starts with a landing

- **WHEN** a stair's first segment is a landing
- **THEN** the checks report an ERROR against the stair

#### Scenario: Ends with a top landing

- **WHEN** a stair's last segment is a landing whose boundary meets the last flight's end
- **THEN** the checks report no error

#### Scenario: Adjacent landings

- **WHEN** a stair has two landing segments in a row
- **THEN** the checks report an ERROR against the stair

#### Scenario: Zero-length flight

- **WHEN** a flight's start and end points are the same
- **THEN** the checks report an ERROR against the stair

#### Scenario: Starts with a winder

- **WHEN** a stair's first segment is a winder and its second is a flight
- **THEN** the checks report no error for the segment order

#### Scenario: Winder after a landing

- **WHEN** a winder is the third segment of a stair, after a flight and a landing
- **THEN** the checks report an ERROR against the stair because a closing winder must be preceded by a flight

#### Scenario: Winder is the last segment

- **WHEN** a stair's last segment is a winder preceded by a flight
- **THEN** the checks report no error for the segment order

#### Scenario: Winder in the middle

- **WHEN** a winder is between two flights
- **THEN** the checks report an ERROR against the stair because a winder must be first or last

#### Scenario: Winders at both ends

- **WHEN** a stair is a winder, a flight and a winder
- **THEN** the checks report no error for the segment order

#### Scenario: A winder alone

- **WHEN** a stair's only segment is a winder
- **THEN** the checks report an ERROR against the stair because a first winder must be followed by a flight

### Requirement: Winders meet their flight

The flight after an opening winder SHALL start on the winder's exit edge, the outline's edge from its
`pivot` to its exit point: both ends of its start edge SHALL lie on that edge within 1 mm, and the
flight SHALL run away from the outline. The flight before a closing winder SHALL end on the winder's
entry edge, the outline's edge from its `pivot` to its entry point: both ends of its end edge SHALL
lie on that edge within 1 mm, and the flight SHALL run into the outline. A flight that does not SHALL
be an ERROR against the winder.

#### Scenario: Flight misses the exit edge

- **WHEN** the flight after a winder starts 100 mm from the winder's exit edge
- **THEN** the checks report an ERROR against the winder

#### Scenario: Flight overhangs the exit edge

- **WHEN** the flight after a winder is wider than the exit edge, so its start edge runs past the edge's end
- **THEN** the checks report an ERROR against the winder

#### Scenario: Flight runs back into the winder

- **WHEN** the flight after a winder starts on the exit edge but heads into the winder's outline
- **THEN** the checks report an ERROR against the winder

#### Scenario: Flight fits the exit edge

- **WHEN** the flight after a winder starts at the middle of the exit edge, is as wide as the edge and heads away from the outline
- **THEN** the checks report no ERROR for the winder

#### Scenario: Narrower flight

- **WHEN** the flight after a winder is narrower than the exit edge and starts on it
- **THEN** the checks report no ERROR for the winder

#### Scenario: Flight before a closing winder misses the entry edge

- **WHEN** the flight before a closing winder ends 100 mm from the winder's entry edge
- **THEN** the checks report an ERROR against the winder

#### Scenario: Flight before a closing winder overhangs the entry edge

- **WHEN** the flight before a closing winder is wider than the entry edge, so its end edge runs past the edge's end
- **THEN** the checks report an ERROR against the winder

#### Scenario: Flight before a closing winder runs away from it

- **WHEN** the flight before a closing winder ends on the entry edge but heads away from the winder's outline
- **THEN** the checks report an ERROR against the winder

#### Scenario: Flight fits a closing winder's entry edge

- **WHEN** the flight before a closing winder ends at the middle of the entry edge, is as wide as the edge and heads into the outline
- **THEN** the checks report no ERROR for the winder

#### Scenario: Both winders met

- **WHEN** a stair is a winder, a flight that fits its exit edge, and a winder whose entry edge the flight fits
- **THEN** the checks report no ERROR against either winder
