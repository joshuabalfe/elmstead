## MODIFIED Requirements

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

## ADDED Requirements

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
