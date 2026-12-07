# Spec Delta

## MODIFIED Requirements

### Requirement: Opening and component helpers

`door` and `window` SHALL make openings on a wall, linked to a component if given one. `door` SHALL
set `sillHeight: 0`. `window` SHALL take an optional reveal last, as `door` takes a swing, and
SHALL record `externalSill` when its size gives it. `doorway` SHALL make a plain door opening with
`doorway: true`, no component and no swing. `doorComponent` and `windowComponent` SHALL make
designs. `centredOn` SHALL give the offset that centres an opening on a plan coordinate.

#### Scenario: Door with a component

- **WHEN** `door("door-living", wall, offset, internalDoor, size)` is called
- **THEN** the door's `componentId` is `internalDoor.id` and its `sillHeight` is 0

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

### Requirement: Dormer helper

`dormer(id, plane, { alongEaves, upSlope }, { width, depth, frontHeight, wallThickness,
roofThickness }, roof, window, { name? })` SHALL make a dormer on `plane`, its `roofPlaneId` the
plane's id. It SHALL record the roof's `kind` and `pitch`, and the window's `width`, `height`,
`sillHeight`, `externalSill` when given, and the component's id when one is given. It SHALL compute
no heights, parts or plan positions, and SHALL omit every option that is not given.

#### Scenario: Shed dormer

- **WHEN** `dormer("dormer-attic", rear, { alongEaves: mm(1200), upSlope: mm(800) }, { width: mm(1500), depth: mm(1600), frontHeight: mm(1200), wallThickness: mm(100), roofThickness: mm(150) }, { kind: "shed", pitch: deg(15) }, { width: mm(900), height: mm(1000), sillHeight: mm(300), component: casement })` is called
- **THEN** it returns a dormer with those values, `roofPlaneId` `rear.id` and `componentId`
  `casement.id`

#### Scenario: Gabled dormer

- **WHEN** `dormer` is called with `roof: { kind: "gabled", pitch: deg(40) }`
- **THEN** the stored roof has that kind and pitch

#### Scenario: Without a design

- **WHEN** `dormer` is called with `undefined` for the window's component
- **THEN** the dormer's window has no `componentId` field

#### Scenario: Without a name

- **WHEN** `dormer` is called with no name option
- **THEN** the returned dormer has no `name` field

#### Scenario: Dormer window with its external sill switched off

- **WHEN** `dormer` is called with `externalSill: false` in its window option
- **THEN** the dormer's window has `externalSill: false`
