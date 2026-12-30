# ifc-verification Specification

## Purpose

Two independent checks on every IFC that `build` writes:

- a geometry round-trip in web-ifc, which proves the file builds the geometry the model describes;
- IfcOpenShell validation, which proves the file is valid IFC4.

## Requirements

### Requirement: Geometry round-trip

`build` SHALL re-open the IFC in web-ifc, mesh every element expected to have a body and compare its
mesh volume with the volume expected from the model. A difference of more than 0.1% SHALL be an
ERROR against the element id. An expected element that produces no geometry SHALL be an ERROR.
Container elements that intentionally carry no body, such as `IfcStair`, SHALL NOT be reported as
missing.

#### Scenario: Missing geometry

- **WHEN** web-ifc produces no mesh for an element the model expects to have a body
- **THEN** build reports an ERROR "round-trip: web-ifc produced no geometry for this …"

#### Scenario: Stair container has no body

- **WHEN** a stair is written as an `IfcStair` container with flight and landing bodies
- **THEN** the round-trip does not report the stair container as missing geometry

### Requirement: Expected volumes

The round-trip SHALL expect:

- wall: side elevation area × thickness (length × height when flat), minus each opening's plan area
  within the wall × its height, minus each recess's width × depth × height;
- slab: outline area × thickness;
- door: leaf area × 50 mm plus frame area × 70 mm, except a doorway, which has no filling. A
  panelled leaf is its framework area × 50 mm plus its panel area × 20 mm. A glazed leaf is its
  framing area × 50 mm plus its pane area × 20 mm;
- window: pane area × 50 mm plus frame and bar area × 70 mm, plus the external sill's width at its
  face × 60 mm × 30 mm when one is written.

An opening's plan area SHALL be width × thickness, plus splay × thickness / 2 for a window with a
reveal, where splay is half the thickness × tan(angle).

#### Scenario: Opening does not cut the wall

- **WHEN** a wall's IFC mesh still includes the volume of an opening in it
- **THEN** build reports an ERROR against that wall saying its volume differs from the model

#### Scenario: Splayed opening cut

- **WHEN** a 1200 mm by 1000 mm window in a 400 mm wall has a 45° reveal
- **THEN** the round-trip expects the wall to lose 0.52 m³ for it, not 0.48 m³

#### Scenario: Splay missing from the IFC

- **WHEN** a window has a reveal but its IFC opening is a square box
- **THEN** build reports an ERROR against the wall saying its volume differs from the model

#### Scenario: Gable wall volume

- **WHEN** a pitched wall's IFC mesh volume differs from the area under its top edge × its thickness, minus its openings
- **THEN** build reports an ERROR against that wall saying its volume differs from the model

#### Scenario: Gable running to the floor

- **WHEN** a pitched wall's top edge meets the floor at its ends, so its body is a triangle
- **THEN** the round-trip expects the triangle's area × thickness, the floor-touching stretches contributing no body

#### Scenario: Flat wall volume unchanged

- **WHEN** a flat wall with a `height` and no `profile` is round-tripped
- **THEN** the round-trip expects length × thickness × height, minus its openings, as before

#### Scenario: Panelled door

- **WHEN** an internal 800 mm by 2100 mm door has a 30 mm frame
- **THEN** its expected volume is the framework at 50 mm plus the four panels at 20 mm plus the frame at 70 mm, and build reports no volume error when the IFC matches

#### Scenario: Glazed door

- **WHEN** a glazed 900 mm by 2100 mm door uses a design with 100 mm stiles, a 100 mm head rail, a 900 mm solid lower leaf and three panes with 60 mm bars
- **THEN** its expected volume is the framing at 50 mm plus the panes at 20 mm, and build reports no volume error when the IFC matches

#### Scenario: Window sill volume

- **WHEN** a 1200 mm wide wall window has an external sill
- **THEN** the round-trip expects its panes, frame and bars plus 1200 × 60 × 30 mm³ of sill board

#### Scenario: Window sill suppressed

- **WHEN** a wall window has `externalSill: false`
- **THEN** the round-trip expects no sill volume for it

#### Scenario: Recess cuts the wall

- **WHEN** a 450 mm wall 4000 mm long and 2400 mm high has a recess 700 mm wide, 200 mm deep and 2400 mm high
- **THEN** the round-trip expects the wall to lose 0.336 m³ for it

#### Scenario: Recess missing from the IFC

- **WHEN** a wall has a recess but its IFC wall has no void for it
- **THEN** build reports an ERROR against the wall saying its volume differs from the model

### Requirement: IfcOpenShell validation

`build` SHALL run `validator/validate.py` with `uv run`. The script SHALL pin
`ifcopenshell==0.9.0.post1` and run `ifcopenshell.validate` with EXPRESS rules. It SHALL check
entity and attribute types, inverse attributes and IFC4 where-rules. Each finding SHALL become an
issue with the prefix `ifc:`, against the model id of the element that owns the offending entity.

#### Scenario: Where-rule failure

- **WHEN** a wall is written with a non-positive extrusion depth
- **THEN** build reports `ERROR   wall-…: ifc: … IfcPositiveLengthMeasure.WR1`

#### Scenario: uv missing

- **WHEN** `uv` is not installed
- **THEN** build reports an ERROR "could not run uv — install it with: brew install uv"

#### Scenario: Validator crash

- **WHEN** the validator exits without printing its summary line
- **THEN** build reports an ERROR "validator crashed" with the last lines of its stderr

### Requirement: Validator output is parsed defensively

The validator bridge SHALL parse each stdout line as one JSON object of the expected shape. A line
that is not valid JSON, or whose fields have the wrong types, SHALL become an ERROR issue
containing the offending line, and SHALL NOT throw or hide the validator's summary.

#### Scenario: Non-JSON warning on stdout

- **WHEN** the validator prints `warning: something changed` before its JSON lines
- **THEN** build reports an ERROR quoting that line and still reports the validator's summary

#### Scenario: Malformed JSON finding

- **WHEN** a finding line is truncated JSON
- **THEN** build reports an ERROR quoting the line instead of throwing a syntax error

#### Scenario: Finding line with the wrong shape

- **WHEN** a line is valid JSON but not a validator line, such as `[1]` or `{"level":5}`
- **THEN** build reports an ERROR "validator line has an unexpected shape" quoting the line

### Requirement: Validator invocation is location-independent

The validator SHALL be found relative to the project root, not the process working directory. The
validator's exit status SHALL be considered: exit 1 means validation findings and is normal when a
summary is printed; no parseable summary, or any other exit status, SHALL be an ERROR. The reported
error count SHALL include unparseable output lines.

#### Scenario: Run from another directory

- **WHEN** `build` is invoked from a directory other than the project root
- **THEN** it finds `validator/validate.py` and runs it normally

#### Scenario: Validator exits non-zero without a summary

- **WHEN** the validator exits with status 2 and prints no summary line
- **THEN** build reports an ERROR with the last lines of its stderr

#### Scenario: Validator reports findings

- **WHEN** the validator exits with status 1 and prints a summary with errors
- **THEN** build reports the findings normally and does not call the validator crashed

### Requirement: Stair volumes

The round-trip SHALL expect a stair flight's volume to be its stepped profile area × its width, a
stair landing's to be its outline area × its thickness, and a stair winder's to be the sum, over its
treads, of the tread's plan area × its walking index (1 for the first tread) × the riser height. A
winder's k-th tread's solid is k risers high whether the winder opens the stair or closes it,
because a closing winder's solids start one riser below its base. The `IfcStair` container SHALL
contribute no expected volume, because it has no body. These extend the _Expected volumes_ list,
which keeps the wall, slab, door and window rules — including a window reveal's splay — as they are.

#### Scenario: Stair flight volume

- **WHEN** a stair flight's IFC mesh volume differs from its stepped profile area × width
- **THEN** build reports an ERROR against that flight

#### Scenario: Stair landing volume

- **WHEN** a stair landing's IFC mesh volume differs from its outline area × thickness
- **THEN** build reports an ERROR against that landing

#### Scenario: Stair winder volume

- **WHEN** a stair winder's IFC mesh volume differs from the sum of its treads' plan areas × walking index × riser height
- **THEN** build reports an ERROR against that winder

#### Scenario: Closing winder volume

- **WHEN** a closing winder's IFC mesh volume differs from the sum of its treads' plan areas × walking index × riser height
- **THEN** build reports an ERROR against that winder

#### Scenario: Winder treads cover the outline

- **WHEN** a winder's treads are summed
- **THEN** their plan areas add up to the winder outline's area, so no part of the outline is left bare or counted twice

#### Scenario: Container expects no volume

- **WHEN** the round-trip lists what a stair contributes
- **THEN** its flights, landings and winders are listed and the `IfcStair` itself is not

### Requirement: Railing volumes

The round-trip SHALL expect a railing's volume to be its 3D length × 50 mm × 40 mm plus each post's
40 mm × 40 mm × height when it is free-standing, and the rail alone when it is wall-mounted. A post
runs from the walking surface to the top of the rail, so the post/rail overlap is counted in both
the expected and mesh volumes. This extends the _Expected volumes_ list, which keeps the wall,
slab, door and window rules — including a window reveal's splay — as they are.

#### Scenario: Railing volume

- **WHEN** a free-standing railing's IFC mesh volume differs from its rail plus post volumes
- **THEN** build reports an ERROR against that railing

#### Scenario: Railing parts add up

- **WHEN** the round-trip lists what a free-standing railing contributes
- **THEN** the top rail and every post are counted, and no extra body is expected

#### Scenario: Wall-mounted railing volume

- **WHEN** the round-trip lists what a wall-mounted railing contributes
- **THEN** only its rail is counted, and no post volume is expected

### Requirement: Roof plane volumes

The round-trip SHALL expect each roof plane's mesh volume to be its outline's plan area ×
`thickness / cos(pitch)`, using the shared roof geometry functions, minus `width × height ×
thickness` for each roof window in it and `width × depth × thickness` for each dormer in it. It
SHALL compare each plane on its own and expect no volume for the `IfcRoof` container. Each roof
window SHALL be expected to have the volume of a wall window of the same size and design: pane area
× 50 mm plus frame and bar area × 70 mm.

#### Scenario: Pitched plane volume

- **WHEN** a 4512 mm × 6000 mm plane at atan(3200 / 4512) with a 200 mm thickness is round-tripped
- **THEN** the round-trip expects 27.072 m² × 0.2 m / cos(pitch), about 6.64 m³

#### Scenario: Plane extruded square to the slope

- **WHEN** a plane's IFC body is extruded along its normal by `thickness`, instead of vertically by
  `thickness / cos(pitch)`
- **THEN** its volume matches but the IFC test on the solid's extrusion direction fails, because a
  volume-only round-trip cannot tell the two apart

#### Scenario: Flat roof volume

- **WHEN** a plane with pitch 0 is round-tripped
- **THEN** the round-trip expects its outline area × thickness, as for a slab

#### Scenario: Plane with a roof window

- **WHEN** that 6.64 m³ plane has a 780 × 980 roof window
- **THEN** the round-trip expects the plane to lose 0.78 × 0.98 × 0.2 ≈ 0.153 m³

#### Scenario: Plane with a dormer

- **WHEN** that 6.64 m³ plane has a dormer 1200 wide and 1600 deep on the slope, cut through the 200
  mm plane
- **THEN** the round-trip expects the plane to lose 1.2 × 1.6 × 0.2 = 0.384 m³

#### Scenario: Roof window not cut

- **WHEN** a roof plane's IFC mesh still includes the volume of its roof window's opening
- **THEN** build reports an ERROR against that plane saying its volume differs from the model

### Requirement: Furnishing volumes

The round-trip SHALL expect a furnishing's volume to be the sum of its parts' volumes at its
effective size. Parts do not overlap, so nothing is counted twice. This extends the _Expected
volumes_ list, which keeps its other rules as they are.

#### Scenario: Furnishing volume

- **WHEN** a furnishing's IFC mesh volume differs from the sum of its part volumes
- **THEN** build reports an ERROR against that furnishing

#### Scenario: Rotation does not change volume

- **WHEN** the same chair is exported at rotation 0 and at rotation 37
- **THEN** both round-trip against the same expected volume

#### Scenario: Hollow fittings

- **WHEN** a bath is round-tripped
- **THEN** its expected volume is that of its rim and floor, not of its overall box

#### Scenario: Overridden size

- **WHEN** a bed gives `width: 900`
- **THEN** its expected volume is that of the parts derived for a 900 mm width

### Requirement: Furnishing classification validates

The IFC validator SHALL accept furnishing types and elements. A furniture or sanitary type whose
predefined type is `USERDEFINED` without an element type SHALL NOT be written.

#### Scenario: Validator passes a furnished model

- **WHEN** a model with every kind of furnishing is built
- **THEN** IfcOpenShell validation reports no errors

#### Scenario: Predefined types are never user-defined

- **WHEN** every kind in the catalogue is exported
- **THEN** none of its types has `PredefinedType` `USERDEFINED` or `NOTDEFINED`

### Requirement: Dormer volumes

The round-trip SHALL expect a dormer's mesh volume, summed over every part that carries its `Tag`,
to be the volume the shared dormer geometry gives: the front wall after its window's cut, the two
cheeks, the dormer roof, and the window's panes, frame and bars and external sill when present. It
SHALL compare the dormer as one element; there is no back wall.

#### Scenario: Dormer volume

- **WHEN** a dormer's summed IFC mesh volume differs from the shared geometry's volume for its
  value
- **THEN** build reports an ERROR against the dormer saying its volume differs from the model

#### Scenario: Dormer roof too thick

- **WHEN** the writer extrudes the dormer roof 20 mm too thick
- **THEN** the dormer's summed volume is larger and the round-trip reports it

#### Scenario: Missing part

- **WHEN** a dormer's cheek is written with no body
- **THEN** the dormer's summed volume is short and the round-trip reports it

#### Scenario: Dormer window sill

- **WHEN** a dormer's window has an external sill
- **THEN** the dormer's expected volume includes the sill board

#### Scenario: Dormer window sill suppressed

- **WHEN** a dormer's window has `externalSill: false`
- **THEN** the dormer's expected volume excludes the sill board

### Requirement: Shared Tags accumulate

The geometry map SHALL sum the volume and triangles of every mesh with the same `Tag`, and report
`COMPOUND` when a `Tag` has more than one part. A `Tag` with one mesh SHALL keep its own IFC type.

#### Scenario: Dormer parts

- **WHEN** a dormer's parts share its `Tag`
- **THEN** the map's volume and triangles for that `Tag` are their sums, and its `ifcType` is
  `COMPOUND`

#### Scenario: One mesh

- **WHEN** a roof plane has its own `Tag` and one mesh
- **THEN** the map reports `IfcSlab` for it, as before

### Requirement: Beam volume

The round-trip SHALL expect a beam's mesh volume to be its 3D run length × `width` × `depth`, using
the shared beam geometry, and SHALL compare the beam as one element.

#### Scenario: Level beam volume

- **WHEN** a level beam 4000 mm long, 200 mm wide and 250 mm deep is round-tripped
- **THEN** the round-trip expects 4000 × 200 × 250 = 0.2 m³

#### Scenario: Sloped beam volume

- **WHEN** a beam rises 2000 mm over a 4000 mm plan run, with `width` 100 and `depth` 150
- **THEN** the round-trip expects its 3D length √(4000² + 2000²) × 100 × 150, not its plan length

#### Scenario: Wrong depth

- **WHEN** the writer extrudes a beam 20 mm deeper than the model says
- **THEN** the beam's mesh volume is larger and the round-trip reports it

### Requirement: Truss volumes

The round-trip SHALL expect a truss's mesh volume, summed over every part carrying its `Tag`, to be
its two top chords and its collar: each chord's 3D run × `width` × `depth`, and the collar's length
between the chord top lines at `collarTop` × `width` × `depth`. It SHALL compare the truss as one
element; the assembly has no body.

#### Scenario: Three-member truss volume

- **WHEN** a truss's summed IFC mesh volume differs from the shared geometry's volume for its value
- **THEN** build reports an ERROR against the truss saying its volume differs from the model

#### Scenario: Missing member

- **WHEN** a truss collar is written with no body
- **THEN** the truss's summed volume is short and the round-trip reports it

#### Scenario: Collar not at the stored height

- **WHEN** the writer places the collar 100 mm above `collarTop`
- **THEN** its length between the chords is shorter, the summed volume differs, and the round-trip
  reports it

#### Scenario: Shared tag

- **WHEN** a truss's three members share its `Tag`
- **THEN** the geometry map reports `COMPOUND` for that `Tag`, and its volume is their sum

### Requirement: Gutter volume

The round-trip SHALL expect a gutter's mesh volume to be its section area × its 3D run length, using
the shared gutter geometry, and SHALL compare the gutter as one element. The section area SHALL be
`width × depth − (width − 2 × thickness) × (depth − thickness)`.

#### Scenario: Level gutter volume

- **WHEN** a level gutter 6000 mm long, 120 mm wide and 100 mm deep with a 3 mm wall is round-tripped
- **THEN** the round-trip expects 6000 × (120 × 100 − 114 × 97) mm³

#### Scenario: Gutter with a fall

- **WHEN** a gutter 6000 mm long in plan falls 50 mm from `startBase` to `endBase`
- **THEN** the round-trip expects its 3D length √(6000² + 50²) × its section area, not its plan length

#### Scenario: Wrong wall thickness

- **WHEN** the writer makes a gutter's wall 1 mm thicker than the model says
- **THEN** the gutter's mesh volume is larger and the round-trip reports it

### Requirement: Downpipe volume

The round-trip SHALL expect a downpipe's mesh volume to be that of its hollow circle section × its
length (`top − bottom`), and SHALL compare the downpipe as one element. The expected volume SHALL
allow for the polygon that the mesh makes of a circle, so a correct downpipe passes and one that is
too long, too wide or too thick fails.

#### Scenario: Downpipe volume

- **WHEN** a downpipe 4800 mm long, 68 mm across with a 2 mm wall is round-tripped
- **THEN** the round-trip expects `π(34² − 32²) × 4800` mm³ within its stated tolerance

#### Scenario: Wrong length

- **WHEN** the writer extrudes a downpipe 100 mm longer than the model says
- **THEN** the round-trip reports the volume difference

### Requirement: Round-trip body coverage

The round-trip SHALL check every model element whose kind has a body, whether or not the expected
volumes list it. An element of such a kind with no geometry under its id in the IFC SHALL be an
ERROR "round-trip: the writer wrote no geometry for this <kind>" against its id. An element the
expected volumes already report as missing SHALL NOT be reported twice.

#### Scenario: A kind the writer and the expected volumes both miss

- **WHEN** a model has a furnishing, and the IFC has no geometry tagged with its id and the expected volumes leave it out
- **THEN** the round-trip reports an ERROR against the furnishing "round-trip: the writer wrote no geometry for this furnishing"

#### Scenario: A missing expected element is reported once

- **WHEN** a wall the expected volumes list has no geometry in the IFC
- **THEN** the round-trip reports one ERROR against the wall, "round-trip: web-ifc produced no geometry for this wall …"

### Requirement: Every node kind has an IFC treatment

Every node kind SHALL be classed as having a body, being a container whose parts carry the bodies,
being an aggregate whose parts carry its id, or having none. A doorway SHALL have none. Only kinds
with a body or an aggregate SHALL be checked for geometry.

#### Scenario: Containers and bodiless kinds are not reported

- **WHEN** a model with a stair, a roof, a room, a recess, a doorway and components is round-tripped and its IFC is complete
- **THEN** the round-trip reports no coverage issue for the stair, the roof, the room, the recess, the doorway or the components

### Requirement: Chimney volume

The round-trip SHALL expect a chimney's mesh volume to be the sum of its parts, using the shared
chimney geometry: the body's plan run × its `thickness` × its height, plus the cap's outline × its
`thickness` when there is a cap, plus each pot's analytic cylinder. Because a pot is a solid circle
that web-ifc meshes as a fixed 40-triangle polygon at a measured fraction of the analytic area, the
round-trip SHALL scale the pots' volume by that measured fraction, and SHALL fail a pot mesh that
is not 40 triangles. It SHALL compare the chimney as one element.

#### Scenario: Chimney volume

- **WHEN** a chimney 1200 mm long and 600 mm thick, from −2400 mm up to 5500 mm, is round-tripped
- **THEN** the round-trip expects 1200 × 600 × 7900 mm³

#### Scenario: Capped chimney with pots

- **WHEN** a capped chimney with pots is round-tripped
- **THEN** the expected volume is the body plus the projecting cap plus the meshed pots

#### Scenario: Wrong height

- **WHEN** the writer makes a chimney 100 mm shorter than the model says
- **THEN** the chimney's mesh volume is smaller and the round-trip reports it

#### Scenario: Wrong thickness

- **WHEN** the writer makes a chimney 50 mm thicker than the model says
- **THEN** the chimney's mesh volume is larger and the round-trip reports it

### Requirement: Canopy volume

The round-trip SHALL expect a canopy's mesh volume to be the sum of its parts, using the shared
canopy geometry: the board's run × (its `projection` + the 20 mm embed) × its `depth`, plus twice
the console profile's area × its `width` when it carries corbels. It SHALL compare the canopy as
one element.

#### Scenario: Canopy volume

- **WHEN** a canopy 1500 mm wide, projecting 250 mm and 200 mm deep, with no corbels, is
  round-tripped
- **THEN** the round-trip expects 1500 × 270 × 200 mm³

#### Scenario: Canopy with corbels

- **WHEN** a canopy with corbels is round-tripped
- **THEN** the expected volume is the board plus the two console prisms

#### Scenario: Wrong projection

- **WHEN** the writer makes a canopy project 50 mm less than the model says
- **THEN** the canopy's mesh volume is smaller and the round-trip reports it

#### Scenario: Wrong depth

- **WHEN** the writer makes a canopy's board 50 mm shallower than the model says
- **THEN** the canopy's mesh volume is smaller and the round-trip reports it

### Requirement: Surround volume

The round-trip SHALL expect a surround's mesh volume to be the sum of its band's boxes, using the
shared surround geometry: each jamb's `bandWidth` × `height` × (`proud` + the 20 mm embed), the
head's outer run × `bandWidth` × (`proud` + embed), and the bottom band's outer run × `bandWidth` ×
(`proud` + embed) when `sillHeight` is above 0. The boxes SHALL NOT overlap, so the sum is exact. It
SHALL compare the surround as one element.

#### Scenario: Door surround volume

- **WHEN** a surround 1000 mm wide and 2600 mm high from the floor, 200 mm band and 20 mm proud, is
  round-tripped
- **THEN** the round-trip expects 2 × 200 × 2600 × 40 + 1400 × 200 × 40 mm³

#### Scenario: Window surround volume

- **WHEN** a surround with a positive `sillHeight` is round-tripped
- **THEN** the expected volume adds the bottom band

#### Scenario: Wrong proud

- **WHEN** the writer makes a surround stand 10 mm less proud than the model says
- **THEN** the surround's mesh volume is smaller and the round-trip reports it

#### Scenario: Wrong band width

- **WHEN** the writer makes a surround's band 50 mm narrower than the model says
- **THEN** the surround's mesh volume is smaller and the round-trip reports it

### Requirement: Validation results are cached by content

`build` SHALL record each IfcOpenShell result that has no ERROR under the output folder, in
`.validate-cache/`, keyed by a hash of the IFC's bytes and of the validator's files (see "Changed
validator"). An IFC whose key has a record SHALL NOT be revalidated: its findings
SHALL be replayed from the record and its `valid` line SHALL end `(ifcopenshell.validate, cached)`.
A result with an ERROR SHALL never be recorded. The geometry round-trip SHALL run on every build.

#### Scenario: Unchanged IFC

- **WHEN** a model is built twice and its IFC is byte for byte the same
- **THEN** the second build does not run the validator for it, and prints `0 errors, 0 warnings (ifcopenshell.validate, cached)`

#### Scenario: Changed IFC

- **WHEN** a model is changed so its IFC's bytes differ, and it is built again
- **THEN** the validator runs on the new IFC

#### Scenario: Changed validator

- **WHEN** `validator/validate.py`, its lock file `validator/validate.py.lock`, or `src/backend/ifc/validate.ts` (the bridge that reads its lines) changes
- **THEN** no earlier record is used, and every IFC is validated again

#### Scenario: A failure is not cached

- **WHEN** the validator reports an ERROR for an IFC, or crashes, and the same IFC is built again
- **THEN** the validator runs again and the ERROR is reported again

#### Scenario: Round-trip on a cached IFC

- **WHEN** an IFC's validation comes from the cache
- **THEN** the geometry round-trip still runs and reports its own line

### Requirement: A result is recorded only for the bytes the validator checked

The validator SHALL report the SHA-256 of the bytes it validated, on each file's summary line, and
SHALL validate a copy of the bytes it hashed. The build SHALL record a result only when that digest
equals the hash of the IFC bytes the record's key was made from. A file the validator could not read
has no digest and SHALL NOT be recorded.

#### Scenario: The file changes between hashing and validation

- **WHEN** another build replaces an IFC on disk after this build hashed its bytes and before the validator read it
- **THEN** the validator reports the digest of the bytes it read, which differs, and no record is made

#### Scenario: A validator that reports no digest

- **WHEN** a result comes back with no `sha256`
- **THEN** it is not recorded, and the next build validates the IFC again

### Requirement: Validation without the cache

`--no-validate-cache`, or the environment variable `ELMSTEAD_NO_VALIDATE_CACHE` set to `1`, SHALL
validate every IFC and SHALL neither read nor write the cache. CI SHALL set the variable.

#### Scenario: Flag given

- **WHEN** `npm run build models/elmstead -- --no-validate-cache` is run after a build that filled the cache
- **THEN** every IFC is validated, and no `valid` line says `cached`

#### Scenario: CI

- **WHEN** the CI workflow runs the tests
- **THEN** it sets `ELMSTEAD_NO_VALIDATE_CACHE=1`

### Requirement: The validator checks several files per run

`validator/validate.py` SHALL accept one or more IFC paths and validate each in turn in one process.
Every line it prints SHALL name the file it is about, and each file SHALL end with its own summary
line. A file whose validation throws SHALL be reported as an ERROR against that file, and the rest
SHALL still be validated. A file with no summary SHALL be reported as a validator crash.

#### Scenario: Two files, one broken

- **WHEN** the validator is given a valid IFC and one with a where-rule failure
- **THEN** the valid one is reported with 0 errors and the broken one with its ERROR, each against its own file

#### Scenario: One file alone and in a run

- **WHEN** the same IFC is validated alone and as the second file of a run
- **THEN** both report the same findings and counts

### Requirement: A build keeps its validators running

A build SHALL validate its IFCs with long-lived validators (`validate.py --stdin`, one path per line,
each answered as soon as it is validated), at most four at once, rather than starting the validator
for each IFC. A validator that dies SHALL have the file it was on reported as a crash, and the
files queued behind it SHALL be sent to a new validator, so a crash fails only the file it happened
on. The CLI SHALL exit when its work is done.

#### Scenario: Sixteen IFCs

- **WHEN** a build writes sixteen IFCs, none of them cached
- **THEN** at most four validators are started, and each file is reported as it would be alone

#### Scenario: Validator dies

- **WHEN** a validator exits while a file is waiting on it
- **THEN** that file is reported as `validator crashed` with the last lines of the validator's stderr, and is not cached

#### Scenario: Files queued behind a crash

- **WHEN** a validator dies on one file while other files are queued behind it
- **THEN** the queued files are validated by a new validator and reported as they would be alone
