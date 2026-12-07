# Spec Delta

## MODIFIED Requirements

### Requirement: Opening and component helpers

`door` and `window` SHALL make openings on a wall, linked to a component if given one. `door` SHALL
set `sillHeight: 0`. `window` SHALL take an optional reveal last, as `door` takes a swing, and
SHALL record `externalSill` when its size gives it. `doorway` SHALL make a plain door opening with
`doorway: true`, no component and no swing. It SHALL take an optional `sillHeight`, default 0, so
that it can make a hole above the floor. `doorComponent` and `windowComponent` SHALL make
designs. `centredOn` SHALL give the offset that centres an opening on a plan coordinate.

#### Scenario: Door with a component

- **WHEN** `door("door-living", wall, offset, internalDoor, size)` is called
- **THEN** the door's `componentId` is `internalDoor.id` and its `sillHeight` is 0

#### Scenario: Doorway above the floor

- **WHEN** `doorway("hole-front", wall, offset, { width: mm(100), height: mm(100), sillHeight: mm(450) })` is called
- **THEN** the opening has `kind: "door"`, `doorway: true`, `sillHeight: 450`, and no component or swing

#### Scenario: Doorway

- **WHEN** `doorway("doorway-hall", wall, offset, size)` is called
- **THEN** the opening has `kind: "door"`, `doorway: true`, `sillHeight: 0`, and no component or swing

#### Scenario: Centred window

- **WHEN** `centredOn(wall, at, width)` is used as a window's offset
- **THEN** the window's centre lies at plan coordinate `at` along that wall

#### Scenario: Window with a reveal

- **WHEN** `window("window-living", wall, offset, frontWindow, size, { face: "left", angle: deg(45) })` is called
- **THEN** the window's `reveal` is `{ face: "left", angle: 45 }`

#### Scenario: Window without a reveal

- **WHEN** `window` is called without a reveal
- **THEN** the window has no `reveal` field

#### Scenario: Window with its external sill switched off

- **WHEN** `window("window-living", wall, offset, frontWindow, { width, height, sillHeight, externalSill: false })` is called
- **THEN** the window has `externalSill: false`

#### Scenario: Window without a sill option

- **WHEN** `window` is called without `externalSill` in its size
- **THEN** the window has no `externalSill` field, so the default sill applies

## ADDED Requirements

### Requirement: Gutter helper

`gutter(id, start, end, { startBase, endBase, width, depth, thickness, outletId?, name? })` SHALL
make a gutter with those points and values. It SHALL record no derived geometry and SHALL omit
`name` and `outletId` when they are not given.

#### Scenario: Gutter with a fall

- **WHEN** `gutter("gutter-front", pt(0, 0), pt(0, 6000), { startBase: mm(450), endBase: mm(400), width: mm(120), depth: mm(100), thickness: mm(3) })` is called
- **THEN** it returns a gutter with those points, heights and section

#### Scenario: With an outlet

- **WHEN** `gutter` is called with `outletId: "hole-front"`
- **THEN** the returned gutter carries that `outletId`

#### Scenario: Without a name or outlet

- **WHEN** `gutter` is called with neither
- **THEN** the returned gutter has no `name` or `outletId` field

### Requirement: Downpipe helper

`downpipe(id, at, { top, bottom, diameter, thickness, outletId?, name? })` SHALL make a downpipe
with those values. It SHALL record no derived geometry and SHALL omit `name` and `outletId` when
they are not given.

#### Scenario: Downpipe down a wall

- **WHEN** `downpipe("downpipe-front", pt(-60, 2000), { top: mm(4850), bottom: mm(0), diameter: mm(68), thickness: mm(2) })` is called
- **THEN** it returns a downpipe with that plan point, heights and section

#### Scenario: Reaching below the storey

- **WHEN** `downpipe` is called with a negative `bottom`
- **THEN** the returned downpipe carries it unchanged

#### Scenario: Without a name or outlet

- **WHEN** `downpipe` is called with neither
- **THEN** the returned downpipe has no `name` or `outletId` field
