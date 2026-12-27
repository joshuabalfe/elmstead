# Spec Delta

## MODIFIED Requirements

### Requirement: Opening and component helpers

`door` and `window` SHALL make openings on a wall, linked to a component if given one. `door` SHALL
set `sillHeight: 0`. `window` SHALL take an optional reveal last, as `door` takes a swing, and
SHALL record `externalSill` when its size gives it and `arch` when its size gives it. `doorway` SHALL
make a plain door opening with `doorway: true`, no component and no swing. It SHALL take an optional
`sillHeight`, default 0, so that it can make a hole above the floor. `doorComponent` and
`windowComponent` SHALL make designs. `centredOn` SHALL give the offset that centres an opening on a
plan coordinate.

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

#### Scenario: Window with an arch

- **WHEN** `window("window-gable", wall, offset, design, { width, height, sillHeight, arch: { rise: mm(600) } })` is called
- **THEN** the window has `arch: { rise: 600 }`

#### Scenario: Window without an arch

- **WHEN** `window` is called without `arch` in its size
- **THEN** the window has no `arch` field, so its head stays square
