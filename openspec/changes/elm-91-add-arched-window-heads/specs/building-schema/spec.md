# Spec Delta

## MODIFIED Requirements

### Requirement: Openings

An opening SHALL be a `door`, a `window` or a `roofWindow` (see _Roof window shape_), discriminated
by `kind`, and MAY name its design by `componentId`. A door or window SHALL name its host wall by
`wallId` and have an `offsetAlongWall`, `width`, `height` and `sillHeight`. A door MAY have a
`swing` of `{ hinge: start|end, side: left|right }`, or `doorway: true` for an opening with no leaf,
component or swing, or `sliding: true` for a leaf that slides in tracks: no swing arc on the plan
and a sliding operation in the IFC (`DOUBLE_DOOR_SLIDING` for a set of leaves, `SLIDING_TO_LEFT` for one). `sliding` SHALL exclude `swing` and `doorway`. A window MAY
have a `reveal` of `{ face: left|right, angle }`, MAY have `externalSill: false` to turn off its
default external sill, and MAY have an `arch` of `{ rise }` (see _Arched heads_). `arch` SHALL exclude
`reveal`.

#### Scenario: Unknown opening kind

- **WHEN** an opening has `kind: "skylight"`
- **THEN** schema validation fails

#### Scenario: Window with a reveal

- **WHEN** a window has `reveal: { face: "left", angle: 45 }`
- **THEN** schema validation passes

#### Scenario: Doorway

- **WHEN** a door has `doorway: true`
- **THEN** schema validation passes; the model checks reject a component or swing on it

#### Scenario: Door with a reveal

- **WHEN** a door has a `reveal`
- **THEN** schema validation fails, because doors do not have reveals

#### Scenario: Roof window

- **WHEN** an opening has `kind: "roofWindow"`, a `roofPlaneId`, `offsetAlongEaves` 1200,
  `offsetUpSlope` 600, `width` 780 and `height` 980
- **THEN** schema validation passes

#### Scenario: Roof window on a wall

- **WHEN** a roof window carries a `wallId` or a `sillHeight`
- **THEN** schema validation fails, because the strict object does not define them

#### Scenario: Sliding door

- **WHEN** a door has `sliding: true`
- **THEN** schema validation passes; the plan draws its leaves in tracks without a swing arc and
  the IFC operation is a sliding one (`DOUBLE_DOOR_SLIDING` with more than one leaf)

#### Scenario: Sliding door with a swing

- **WHEN** a door has `sliding: true` and a `swing`
- **THEN** schema validation fails, because a sliding leaf has no handing

#### Scenario: Sliding doorway

- **WHEN** a door has `sliding: true` and `doorway: true`
- **THEN** schema validation fails, because a doorway has no leaf to slide

#### Scenario: Window with an arch

- **WHEN** a 1200 mm wide window has `arch: { rise: 600 }`
- **THEN** schema validation passes

#### Scenario: Arch with a reveal

- **WHEN** a window has both an `arch` and a `reveal`
- **THEN** schema validation fails, because an arched head excludes a splayed reveal

#### Scenario: Arch on a door

- **WHEN** a door has an `arch`
- **THEN** schema validation fails, because the strict door object does not define it

#### Scenario: Rolling door

- **WHEN** a door has `rolling: true`
- **THEN** schema validation passes; the plan draws a curtain line without a swing arc and the IFC
  operation is `ROLLINGUP`

#### Scenario: Rolling door with a swing

- **WHEN** a door has `rolling: true` and a `swing`
- **THEN** schema validation fails, because a rolling curtain has no handing

#### Scenario: Rolling doorway

- **WHEN** a door has `rolling: true` and `doorway: true`
- **THEN** schema validation fails, because a doorway has no curtain to roll

#### Scenario: Rolling and sliding

- **WHEN** a door has `rolling: true` and `sliding: true`
- **THEN** schema validation fails, because a door has one operation

#### Scenario: Door without rolling

- **WHEN** a door omits `rolling`
- **THEN** schema validation, the plan and the IFC are exactly as before

## ADDED Requirements

### Requirement: Arched heads

A window's `arch` SHALL be a circular head spanning the window's `width`, rising `rise` above the
springing line at `height - rise`, so the apex is at `height`. `rise` SHALL be more than 0 and at most
half the `width`. A `rise` of half the width is a full semicircle; a smaller `rise` is a segmental arch.
A window without `arch` keeps its square head. The `rise ≤ width/2` and `arch`-excludes-`reveal` rules
are enforced by the zod schema on parse, not by the exported JSON Schema.

#### Scenario: Semicircular arch

- **WHEN** a 1200 mm wide window has `arch: { rise: 600 }`
- **THEN** the head is a semicircle of radius 600 mm springing at `height - 600`, with the apex at `height`

#### Scenario: Segmental arch

- **WHEN** a 1200 mm wide window has `arch: { rise: 300 }`
- **THEN** the head is a segmental arc of radius 750 mm rising 300 mm above the springing line at `height - 300`

#### Scenario: Zero rise

- **WHEN** a window's arch rise is `0`
- **THEN** schema validation fails

#### Scenario: Rise more than half the width

- **WHEN** a 1200 mm wide window has `arch: { rise: 700 }`
- **THEN** schema validation fails, because a circular head spanning the width cannot rise above a semicircle
