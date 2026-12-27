# Spec Delta

## ADDED Requirements

### Requirement: Arched heads

A window MAY carry an `arch` of `{ rise }`: a circular head spanning the window's `width`, rising
`rise` above the springing line at `height - rise`, so the apex is at `height`. `rise` SHALL be more
than 0 and at most half the `width`. A `rise` of half the width is a full semicircle; a smaller `rise`
is a segmental arch. `arch` SHALL exclude `reveal`. A window without `arch` keeps its square head.

#### Scenario: Semicircular arch

- **WHEN** a 1200 mm wide window has `arch: { rise: 600 }`
- **THEN** schema validation passes; the head is a semicircle of radius 600 mm springing at `height - 600`, with the apex at `height`

#### Scenario: Segmental arch

- **WHEN** a 1200 mm wide window has `arch: { rise: 300 }`
- **THEN** schema validation passes; the head is a segmental arc rising 300 mm above the springing line at `height - 300`

#### Scenario: Zero rise

- **WHEN** a window's arch rise is `0`
- **THEN** schema validation fails

#### Scenario: Rise more than half the width

- **WHEN** a 1200 mm wide window has `arch: { rise: 700 }`
- **THEN** schema validation fails, because a circular head spanning the width cannot rise above a semicircle

#### Scenario: Arch on a door

- **WHEN** a door has an `arch`
- **THEN** schema validation fails, because doors do not have arched heads

#### Scenario: Arch with a reveal

- **WHEN** a window has both an `arch` and a `reveal`
- **THEN** schema validation fails, because an arched head excludes a splayed reveal
