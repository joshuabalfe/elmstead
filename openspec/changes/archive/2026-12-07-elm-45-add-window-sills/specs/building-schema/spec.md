# Spec Delta

## ADDED Requirements

### Requirement: External window sills

A wall window and a dormer window SHALL have an external sill by default. `externalSill: false`
SHALL suppress it; omitting the field or giving `externalSill: true` SHALL leave it on. The field
SHALL be a boolean and SHALL NOT appear on a roof window.

#### Scenario: Sill by default

- **WHEN** a wall window omits `externalSill`
- **THEN** schema validation passes and the window has an external sill

#### Scenario: Sill suppressed

- **WHEN** a wall window has `externalSill: false`
- **THEN** schema validation passes and the window has no external sill

#### Scenario: Dormer window sill

- **WHEN** a dormer's window has `externalSill: false`
- **THEN** schema validation passes and that window has no external sill

#### Scenario: Roof window has no sill

- **WHEN** a roof window carries `externalSill`
- **THEN** schema validation fails, because the strict object does not define it

#### Scenario: Non-boolean sill

- **WHEN** a wall window has `externalSill: "yes"`
- **THEN** schema validation fails

## MODIFIED Requirements

### Requirement: Openings

An opening SHALL be a `door`, a `window` or a `roofWindow` (see _Roof window shape_), discriminated
by `kind`, and MAY name its design by `componentId`. A door or window SHALL name its host wall by
`wallId` and have an `offsetAlongWall`, `width`, `height` and `sillHeight`. A door MAY have a
`swing` of `{ hinge: start|end, side: left|right }`, or `doorway: true` for an opening with no leaf,
component or swing. A window MAY have a `reveal` of `{ face: left|right, angle }` and MAY have
`externalSill: false` to turn off its default external sill.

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

### Requirement: Dormer window

A dormer's `window` SHALL have a positive `width` and `height` and a non-negative `sillHeight`,
measured above the host plane's top surface at the front face, MAY name a window `componentId`, and
MAY have `externalSill: false` to turn off its default external sill. It SHALL be centred across the
front wall. It SHALL NOT carry an `offsetAlongWall`, `wallId`, `reveal` or `swing`.

#### Scenario: Component and sill

- **WHEN** a dormer window has `componentId`, `width` 900, `height` 1200 and `sillHeight` 300
- **THEN** schema validation passes

#### Scenario: Window with a wall

- **WHEN** a dormer window carries a `wallId`
- **THEN** schema validation fails, because the strict object does not define it

#### Scenario: Negative sill

- **WHEN** a dormer window has `sillHeight: -1`
- **THEN** schema validation fails

#### Scenario: External sill switched off

- **WHEN** a dormer window has `externalSill: false`
- **THEN** schema validation passes
