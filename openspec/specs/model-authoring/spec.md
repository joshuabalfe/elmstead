# model-authoring Specification

## Purpose

How a building model is written: a TypeScript module in `models/`, using unit and geometry helpers
from `src/model/index.ts`, so dimensions can be named once and derived from each other.

## Requirements

### Requirement: Models are TypeScript modules

A model SHALL be either a `.ts` file whose default export is a `BuildingModel`, or a folder whose
`index.ts` default-exports one. The model's name SHALL be the file name without its extension, or
the folder name for a folder model. The name is used for every output file.

#### Scenario: Folder model

- **WHEN** a command is given `models/elmstead` or `models/elmstead/index.ts`
- **THEN** it loads `models/elmstead/index.ts` and names the outputs `elmstead`

#### Scenario: Single-file model

- **WHEN** a command is given `models/<name>.ts`
- **THEN** outputs are named `<name>`

### Requirement: Loading validates through JSON

Loading SHALL import the model, round-trip its default export through JSON, and parse the result
with the schema. A model that throws, has no default export, or fails the schema SHALL produce
ERROR issues and no model.

#### Scenario: No default export

- **WHEN** a model file has no default export
- **THEN** loading fails with "model has no default export"

#### Scenario: Model throws

- **WHEN** evaluating the model throws
- **THEN** loading fails with an ERROR that includes the stack trace

### Requirement: Schema errors name the element

Each schema error SHALL be reported against the nearest enclosing element id on its path, with the
JSON path and the schema message.

#### Scenario: Bad wall thickness

- **WHEN** wall `wall-south` has a non-positive thickness
- **THEN** the issue reads `ERROR   wall-south: schema: storeys.0.walls.0.thickness: …`

### Requirement: Branded millimetre units

`mm(n)` and `m(n)` SHALL return a branded `Mm` integer and SHALL throw if the value is not a whole
number of millimetres. A bare number SHALL NOT type-check as `Mm`. Arithmetic helpers SHALL keep
values as `Mm`:

- `add`, `sub` and `neg`;
- `scale`, which rounds to the nearest mm;
- `div`, which throws unless exact;
- `divRound`.

`deg(n)` SHALL accept any finite number.

#### Scenario: Fractional metres

- **WHEN** a model calls `m(1.2345)`
- **THEN** it throws a RangeError

#### Scenario: Inexact division

- **WHEN** a model calls `div(mm(1000), 3)`
- **THEN** it throws a RangeError

### Requirement: Wall and room helpers

The helpers SHALL only build plain schema values. `defineBuilding` SHALL fill in `schemaVersion`.
`wall` SHALL be centre-justified by default. `rectWalls` SHALL make four left-justified
external walls, counter-clockwise, whose outer faces form the given rectangle. `face` SHALL give the
coordinate of a named face of an axis-aligned wall, `faceCrossing` where a face of a wall at any
angle crosses a given x or y, and `rectRoom` a rectangular room.

#### Scenario: Rectangle of external walls

- **WHEN** `rectWalls("wall", pt(0,0), m(8), m(6), { thickness: mm(200), … })` is called
- **THEN** the walls' outer faces lie on x=0, x=8000, y=0 and y=6000, and their corners neither overlap nor leave gaps

#### Scenario: Pitched wall helper

- **WHEN** `wall("wall-gable", start, end, { thickness, profile, justification })` is called with a top-edge profile
- **THEN** it returns a wall carrying that `profile` and no `height`

#### Scenario: Flat wall helper unchanged

- **WHEN** `wall("wall-flat", start, end, { thickness, height, justification })` is called with a height
- **THEN** it returns a wall carrying that `height` and no `profile`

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

### Requirement: Plan coordinates

Each storey's plan SHALL use x east and y north, in mm. Heights SHALL be measured up from the
storey's `elevation`. `site.northAngle` SHALL be true north's angle counter-clockwise from plan +y,
defaulting to 0. `site.frontAngle` SHALL be the front's outward direction, counter-clockwise from
plan +y, defaulting to 180 (plan south).

#### Scenario: North angle omitted

- **WHEN** `site.northAngle` is left out
- **THEN** true north is taken as plan +y

#### Scenario: Front angle omitted

- **WHEN** `site.frontAngle` is left out
- **THEN** the front faces plan south

### Requirement: Stair helpers

`stairFlight(id, start, end, { width, risers })`, `stairLanding(id, outline, { thickness })` and
`stair(id, toStorey, segments, { name? })` SHALL build plain stair values. `stair` SHALL take the
destination storey or its id and record the id as `toStoreyId`, and SHALL record `name` only when
given. The helpers SHALL NOT compute elevations; the model supplies plan geometry and riser counts
only.

#### Scenario: Assembling a half-turn stair

- **WHEN** a model passes a lower flight, a half landing and an upper flight to `stair("stair-main", firstFloor, …)`
- **THEN** the stair's `toStoreyId` is `firstFloor.id` and its segments are in the given order

#### Scenario: Destination given by id

- **WHEN** `stair("stair-main-upper", "storey-first-floor", [upper], { name: "Main stair, upper flight" })` is called
- **THEN** the stair's `toStoreyId` is `storey-first-floor` and its `name` is `Main stair, upper flight`

#### Scenario: Without a name

- **WHEN** `stair` is called without a name
- **THEN** the stair has no `name` field

#### Scenario: Flight values

- **WHEN** `stairFlight("stair-flight-lower", start, end, { width: mm(825), risers: 8 })` is called
- **THEN** it returns a flight with those points, width and riser count

#### Scenario: Landing values

- **WHEN** `stairLanding("stair-landing-half", outline, { thickness: mm(150) })` is called
- **THEN** it returns a landing with that outline and thickness

### Requirement: Derived stair dimensions are plain numbers

Derived stair dimensions — the riser height, each flight's going and every segment's level — SHALL be
plain `number` millimetres, not the branded `Mm`. `Mm` is an integer brand, so `mm()` and `div()`
throw on a fraction and `divRound()` would round a 3050 / 16 riser to 191 mm, making sixteen risers
reach 3056 mm and miss the target storey. The IFC writer's `len` and `posLen` already take a plain
number, so nothing converts on the way out.

#### Scenario: Fractional riser height

- **WHEN** a stair geometry helper divides a 3050 mm rise into 16 risers
- **THEN** it returns 190.625 as a `number`, without passing it through `mm()`

#### Scenario: Division that must not round

- **WHEN** the helper divides a rise by a riser count
- **THEN** it uses plain division, because `div(mm(3050), 16)` throws and `divRound(mm(3050), 16)` gives 191

### Requirement: Railing helper

`railing(id, start, end, { height, startBase?, endBase?, mounting? })` SHALL build a plain railing
value. It SHALL NOT compute levels, slope or post positions. It SHALL record the bases exactly as
given and SHALL omit both when neither is given; an omitted base means 0 to every consumer. It
SHALL record `mounting` exactly as given and SHALL omit it when not given, which means
`free-standing`.

#### Scenario: Level railing helper

- **WHEN** `railing("railing-front", start, end, { height: mm(900) })` is called
- **THEN** it returns a railing with a 900 mm height, neither base stored and no mounting stored

#### Scenario: Sloped railing helper

- **WHEN** `railing` is called with `startBase: mm(0)` and `endBase: mm(600)`
- **THEN** those offsets are recorded on the railing exactly as given

#### Scenario: One base omitted

- **WHEN** `railing` is called with `endBase: mm(600)` and no `startBase`
- **THEN** the stored railing has `endBase: 600` and no `startBase`, whose effective value is 0

#### Scenario: Wall-mounted helper

- **WHEN** `railing` is called with `mounting: "wall"`
- **THEN** the stored railing has `mounting: "wall"`

### Requirement: Winder helper

`stairWinder(id, outline, { pivot, entry, risers })` SHALL build a plain winder segment for `stair()`,
recording the outline, pivot, entry and risers as given and checking none of them.

#### Scenario: Assembling a winding stair

- **WHEN** a model passes a winder and a flight to `stair("stair-main", firstFloor, …)`
- **THEN** the stair's `toStoreyId` is `firstFloor.id` and its segments are the winder then the flight

#### Scenario: Winder values as given

- **WHEN** `stairWinder("stair-winder-turn", outline, { pivot, entry, risers: 3 })` is called
- **THEN** the result has `kind: "winder"`, that id, that outline, that pivot, that entry and 3 risers

### Requirement: Roof helpers

`roofPlane(id, outline, { eaves, eavesHeight, pitch, thickness })` SHALL build a plain roof-plane
value, and `roof(id, planes, { name? })` a plain roof value. Neither SHALL compute heights, ridges
or volumes. The model supplies the plan geometry, the eaves, the pitch and the thickness only. A
model that derives a pitch from its own constants SHALL pass it in degrees, as for every other `Deg`.

#### Scenario: Plane values

- **WHEN** `roofPlane("roof-attic-front", outline, { eaves: { start, end }, eavesHeight: mm(0), pitch: deg(35), thickness: mm(200) })` is called
- **THEN** it returns a plane with exactly those values and no derived heights

#### Scenario: Assembling a gable roof

- **WHEN** `roof("roof-attic", [front, rear])` is called
- **THEN** it returns a roof whose planes are `front` and `rear`, in that order

### Requirement: Furnishing helper

`furnishing(id, kind, at, { name?, rotation?, elevationOffset?, width?, depth?, height? })` SHALL
build a plain furnishing value. It SHALL NOT compute parts, footprints or default sizes. It SHALL
record each option exactly as given and SHALL omit every option that is not given.

#### Scenario: Minimal furnishing helper

- **WHEN** `furnishing("sofa-living", "sofa", pt(mm(3000), mm(2000)))` is called
- **THEN** it returns a furnishing with that id, kind and position and no size, rotation or elevation stored

#### Scenario: Overrides recorded

- **WHEN** `furnishing` is called with `rotation: deg(90)` and `width: mm(900)`
- **THEN** the stored furnishing has that rotation and width and no depth or height

#### Scenario: Unknown kind is a type error

- **WHEN** a model passes a kind that is not in the catalogue, such as `"armchair"`
- **THEN** the model file fails type-checking

### Requirement: Roof window helper

`roofWindow(id, plane, { alongEaves, upSlope }, component, { width, height }, { name? })` SHALL make
a roof window on `plane`, its `roofPlaneId` the plane's id and its `componentId` the component's id
when one is given. It SHALL compute no heights or plan positions.

#### Scenario: Velux-style window

- **WHEN** `roofWindow("roof-window-bathroom", rearPlane, { alongEaves: mm(1200), upSlope: mm(600) }, velux, { width: mm(780), height: mm(980) })` is called
- **THEN** it returns `{ kind: "roofWindow", id: "roof-window-bathroom", roofPlaneId: rearPlane.id, componentId: velux.id, offsetAlongEaves: 1200, offsetUpSlope: 600, width: 780, height: 980 }`

#### Scenario: Without a design

- **WHEN** `roofWindow` is called with `undefined` for the component
- **THEN** the roof window has no `componentId` field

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

### Requirement: Beam helper

`beam(id, start, end, { startTop, endTop, width, depth, name? })` SHALL make a beam with those
points and values. It SHALL record no derived geometry and SHALL omit `name` when it is not given.

#### Scenario: Level beam

- **WHEN** `beam("beam-attic", pt(0, 3000), pt(8000, 3000), { startTop: mm(2400), endTop: mm(2400), width: mm(200), depth: mm(250) })` is called
- **THEN** it returns a beam with those points, heights, width and depth

#### Scenario: Sloped beam

- **WHEN** `beam` is called with different `startTop` and `endTop`
- **THEN** the returned beam carries both heights unchanged

#### Scenario: Without a name

- **WHEN** `beam` is called with no name option
- **THEN** the returned beam has no `name` field

### Requirement: Truss helper

`truss(id, start, end, apex, { baseTop, apexTop, collarTop, width, depth, name? })` SHALL make a
truss with those points and values. It SHALL record no derived member, and SHALL omit `name` when
it is not given.

#### Scenario: Collar truss

- **WHEN** `truss("truss-attic", pt(0, 4000), pt(8000, 4000), pt(4000, 4000), { baseTop: mm(0), apexTop: mm(2500), collarTop: mm(2400), width: mm(100), depth: mm(150) })` is called
- **THEN** it returns a truss with those points, heights, width and depth

#### Scenario: Asymmetric apex

- **WHEN** `truss` is called with an apex closer to its start than its end
- **THEN** the returned truss carries that apex unchanged

#### Scenario: Without a name

- **WHEN** `truss` is called with no name option
- **THEN** the returned truss has no `name` field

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

### Requirement: Recess helper

The model API SHALL provide a `recess()` helper that builds a recess in a wall's face: given an id,
its wall, a compass face of the wall (as `face()` takes), a position along the wall, a width, a
depth, a sill height and a height. It SHALL work out the schema's left or right from the wall's
direction, and SHALL accept `centredOn` and the wall's face positions for its position, as an
opening does.

#### Scenario: Face named in compass terms

- **WHEN** a recess is made on the north face of a wall that runs east
- **THEN** the recess's `face` is `"left"`, and on the south face it is `"right"`

#### Scenario: Diagonal wall

- **WHEN** a recess is made on a compass face of a wall that is not axis-aligned
- **THEN** the helper reports an error, as `face()` does

#### Scenario: Face the wall does not have

- **WHEN** a recess is made on the east face of a wall that runs east
- **THEN** the helper reports an error saying the wall has no east face

#### Scenario: Positioned from the model's names

- **WHEN** a recess is placed between two x positions given by `face()` of other walls
- **THEN** its `offsetAlongWall` and `width` are derived from them and follow if either wall moves

### Requirement: Door swings in compass terms

`door` SHALL accept its swing as the plan compass side of its wall it opens into and the compass
end of the opening it is hinged at, and SHALL record the schema's `side` and `hinge` worked out from
the wall's direction, using the same rule as `recess()`. A `swing(wall, …)` helper SHALL build the
same value on its own. Relative `left`/`right` and `start`/`end` SHALL also be accepted.

#### Scenario: Door opening north on a wall running east

- **WHEN** a door on a wall running plan east opens into `north` and is hinged at `west`
- **THEN** its swing is `{ hinge: "start", side: "left" }`

#### Scenario: The same door on the wall drawn the other way

- **WHEN** the same door is on a wall running plan west, opening into `north`, hinged at `west`
- **THEN** its swing is `{ hinge: "end", side: "right" }`

#### Scenario: Diagonal wall

- **WHEN** a door on a wall that is not axis-aligned is given a compass side or end
- **THEN** the helper reports an error naming the door and the wall

#### Scenario: Direction the wall does not have

- **WHEN** a door on a wall running plan east opens into `east`, or is hinged at `north`
- **THEN** the helper reports an error naming the door and the wall

#### Scenario: Relative swing on a diagonal wall

- **WHEN** a door on a diagonal wall opens into `left` and is hinged at `start`
- **THEN** its swing is `{ hinge: "start", side: "left" }`

#### Scenario: Swing given in the schema's form

- **WHEN** a door is given `{ hinge: "end", side: "right" }`
- **THEN** its swing is recorded exactly as given

### Requirement: Window reveals in compass terms

`window` SHALL accept its reveal's face as a plan compass side of its wall, as well as `left` or
`right`, and SHALL record the schema's `left` or `right` worked out from the wall's direction. It
SHALL report an error for a compass face of a diagonal wall or a face the wall does not have.

#### Scenario: Reveal to the inside of a wall running south

- **WHEN** a window on a wall running plan south is given a reveal `{ face: "east", angle: deg(45) }`
- **THEN** the window's `reveal` is `{ face: "left", angle: 45 }`

#### Scenario: Reveal face the wall does not have

- **WHEN** a window on a wall running plan south is given a reveal on its `north` face
- **THEN** the helper reports an error naming the window and the wall

### Requirement: Slab helper

`slab(id, outline, { thickness, elevationOffset?, name?, material? })` SHALL build a plain slab
value. `elevationOffset` SHALL default to 0, and `name` and `material` SHALL be recorded only when
given.

#### Scenario: Floor slab

- **WHEN** `slab("slab-ground", outline, { thickness: mm(150), name: "Ground floor slab" })` is called
- **THEN** it returns a slab with that outline, thickness and name and `elevationOffset: 0`, and no `material`

#### Scenario: Ground surface

- **WHEN** `slab` is given `elevationOffset: mm(-150)` and `material: "ground"`
- **THEN** the slab records both

### Requirement: Roof slope maths

The model API SHALL provide the slope maths a model needs to place things under or on a roof, taking
pitches in degrees: the pitch of a rise over a plan run, the length on the slope of a plan run, the
rise over a plan run, and the plan run for a rise. These SHALL return exact numbers, for the model
to round once. It SHALL also give a roof plane's underside and top at a plan point, rounded down to
the mm, where a height within float noise of a whole mm counts as that mm.

#### Scenario: Pitch from rise and run

- **WHEN** the pitch of a 1000 mm rise over a 1000 mm run is asked for
- **THEN** it is 45 degrees

#### Scenario: Slope length

- **WHEN** the slope length of a 3000 mm plan run at 60 degrees is asked for
- **THEN** it is 6000 mm, to within rounding error

#### Scenario: Underside of a plane

- **WHEN** the underside of a plane whose eaves are at 2000 mm, rising at 30 degrees, is asked for 1000 mm uphill of the eaves
- **THEN** it is 2577 mm, the exact 2577.35 mm rounded down

#### Scenario: A whole-mm height

- **WHEN** a plane's pitch is taken from a 3200 mm rise over a 4500 mm run, and its underside is asked for 4500 mm uphill of the eaves
- **THEN** it is 3200 mm, not 3199 mm

### Requirement: Models import the authoring API only

A model file SHALL import from `src/` only the model API, and a constraints file also the
constraints API. The model API SHALL export what models need for this, including a wall's length in
whole mm, rounded down. A test SHALL fail when a file under `models/` imports anything else from `src/`.

#### Scenario: Import past the API

- **WHEN** a file under `models/` imports `wallLength` from `src/shared/geometry/wall.js`
- **THEN** the test fails, naming the file and the import

#### Scenario: Wall length

- **WHEN** a model asks the model API for the length of a wall from (0, 0) to (3000, 4000)
- **THEN** it gets 5000 mm

### Requirement: The wall helpers can set a covering

`wall` SHALL accept an optional `covering` and set it on the wall, and without it the wall SHALL be exactly as before.

#### Scenario: A covering is passed through

- **WHEN** `wall` is given a covering
- **THEN** the wall has that covering

### Requirement: rectWalls can cover its outer faces

`rectWalls` SHALL accept an optional `covering` (a colour, and optionally a thickness) and, when
given, set it on each of its four walls with `face` on the outward side. Without it the walls SHALL
be exactly as before.

#### Scenario: All four outer faces are covered

- **WHEN** `rectWalls` is called with a covering colour
- **THEN** each wall's covering face is the one whose side looks out of the rectangle

#### Scenario: Not given, nothing changes

- **WHEN** `rectWalls` is called without a covering
- **THEN** the walls have no covering

### Requirement: Chimney helper

`chimney(id, start, end, { thickness, bottom, top, justification, name?, cap?, pots? })` SHALL make
a chimney with those points and values. It SHALL record no derived geometry, SHALL omit `name`
when it is not given, and SHALL omit `cap` and `pots` when they are not.

#### Scenario: Chimney over a breast

- **WHEN** `chimney("chimney-end", pt(0, 0), pt(1200, 0), { thickness: mm(600), bottom: mm(-2400), top: mm(5500), justification: "left" })` is called
- **THEN** it returns a chimney with that run, thickness, heights and side

#### Scenario: Capped chimney with pots

- **WHEN** `chimney` is called with `cap: { projection: mm(75), thickness: mm(150) }` and
  `pots: { count: 2, diameter: mm(200), height: mm(400) }`
- **THEN** the returned chimney carries both, and neither field when they are left out

#### Scenario: Without a name

- **WHEN** `chimney` is called without a name
- **THEN** the returned chimney has no `name` field

### Requirement: Context model helper

The authoring API SHALL provide `contextModel(id, name, model, { at, rotation?, elevation? })`, which
builds a context reference, and `defineBuilding` SHALL accept a `context` array of them.

#### Scenario: A neighbour

- **WHEN** a model has `context: [contextModel("context-neighbour", "Neighbour", "elmstead-neighbour", { at: pt(mm(0), mm(8425)) })]`
- **THEN** the model loads, and its JSON has one context entry with `rotation` 0 and `elevation` 0

### Requirement: The wall helper can set a material

`wall` SHALL accept an optional `material` and set it on the wall, and without it the wall SHALL be
exactly as before.

#### Scenario: A material is passed through

- **WHEN** `wall` is given `material: "stone"`
- **THEN** the wall has that material

#### Scenario: Not given, nothing changes

- **WHEN** `wall` is called without a material
- **THEN** the wall has no `material` field

### Requirement: Canopy helper

The model API SHALL provide a `canopy()` helper that builds a canopy on a wall's face: given an id,
its wall, a compass face of the wall (as `face()` takes), a position along the wall, a width, an
underside height, a projection and a depth, optionally a name and corbels. It SHALL work out the
schema's left or right from the wall's direction, as `recess()` does, SHALL record no derived
geometry, and SHALL omit `name` and `corbels` when they are not given.

#### Scenario: Canopy over a door

- **WHEN** `canopy("canopy-front", front, "west", mm(0), { width: mm(1500), bottom: mm(2650), projection: mm(250), depth: mm(200) })` is called on a front wall whose outside face is west
- **THEN** it returns a canopy with those values on that wall, its `face` the schema's right

#### Scenario: Face named in compass terms

- **WHEN** a canopy is made on the north face of a wall that runs east
- **THEN** the canopy's `face` is `"left"`, and on the south face it is `"right"`

#### Scenario: Diagonal wall

- **WHEN** a canopy is made on a compass face of a wall that is not axis-aligned
- **THEN** the helper reports an error, as `face()` does

#### Scenario: Face the wall does not have

- **WHEN** a canopy is made on the east face of a wall that runs east
- **THEN** the helper reports an error saying the wall has no east face

#### Scenario: Canopy with corbels

- **WHEN** `canopy` is called with `corbels: { width: mm(120), drop: mm(450), projection: mm(200), inset: mm(40) }`
- **THEN** the returned canopy carries them, and no `corbels` field when they are left out

#### Scenario: Without a name

- **WHEN** `canopy` is called without a name
- **THEN** the returned canopy has no `name` field

### Requirement: Surround helper

The model API SHALL provide a `surround()` helper that builds a surround on a wall's face: given an
id, its wall, a compass face of the wall (as `face()` takes), a position along the wall, a width, a
height, a proud and a band width, optionally a sill height and a name. It SHALL work out the
schema's left or right from the wall's direction, as `recess()` does, SHALL default `sillHeight` to
0, SHALL record no derived geometry, and SHALL omit `name` when it is not given.

#### Scenario: Surround around a door

- **WHEN** `surround("surround-front", front, "west", mm(150), { width: mm(1000), height: mm(2600), proud: mm(20), bandWidth: mm(200) })` is called on a front wall whose outside face is west
- **THEN** it returns a surround with those values on that wall, its `face` the schema's right and
  `sillHeight` 0

#### Scenario: Face named in compass terms

- **WHEN** a surround is made on the north face of a wall that runs east
- **THEN** the surround's `face` is `"left"`, and on the south face it is `"right"`

#### Scenario: Diagonal wall

- **WHEN** a surround is made on a compass face of a wall that is not axis-aligned
- **THEN** the helper reports an error, as `face()` does

#### Scenario: Face the wall does not have

- **WHEN** a surround is made on the east face of a wall that runs east
- **THEN** the helper reports an error saying the wall has no east face

#### Scenario: Without a name

- **WHEN** `surround` is called without a name
- **THEN** the returned surround has no `name` field
