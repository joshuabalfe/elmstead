# Spec Delta

## MODIFIED Requirements

### Requirement: Walls and openings

A wall SHALL be an `IfcWall` (`NOTDEFINED`) with an `Axis` polyline and an extruded `Body`, placed
by its start, direction and justification. Each opening SHALL be an `IfcOpeningElement` that voids
its wall, and its box SHALL extend 10 mm past each wall face. A window with a reveal SHALL be voided
by its plan outline extruded up its height, its splayed jambs continued 10 mm past the face. A window
with an arch SHALL be voided by its elevation profile — a rectangle to the springing line and a
circular arc to the apex — extruded across the wall's thickness, 10 mm past each face.

#### Scenario: Opening cut

- **WHEN** a wall has a window
- **THEN** an `IfcOpeningElement` voids the wall and the window fills that opening

#### Scenario: Splayed opening cut

- **WHEN** a window has a 45° reveal on its wall's left face
- **THEN** its `IfcOpeningElement` is square from the right face to the middle of the wall and widens at 45° on both jambs to the left face

#### Scenario: Window without a reveal is unchanged

- **WHEN** a window has no reveal and no arch
- **THEN** its `IfcOpeningElement` is still a rectangle profile, the window's width by the wall's thickness plus 10 mm each side, extruded up its height

#### Scenario: Arched opening cut

- **WHEN** a window has an arch
- **THEN** its `IfcOpeningElement` is the elevation profile (rectangle below the springing line, arc above) extruded across the wall's thickness plus 10 mm each side, so the void's head is curved

#### Scenario: Flat wall body

- **WHEN** a wall has a `height` and no `profile`
- **THEN** its `Body` is a rectangle profile of its length by its thickness, extruded up its height

#### Scenario: Gable wall body

- **WHEN** a wall has a `profile` top edge rising from eaves to a ridge and back
- **THEN** its `Body` is the closed side profile under that edge, extruded across the wall's thickness, so its top follows the roof line

### Requirement: Windows

A window SHALL fill its opening with an `IfcWindow`: one 50 mm glass panel per pane, plus a 70 mm
deep box for each frame piece and glazing bar. These pieces SHALL NOT overlap. A window with an
external sill SHALL also carry the board described in _External window sills_. An arched window's head
pieces SHALL be arc-clipped profiles rather than boxes; the pieces SHALL still not overlap and their
areas SHALL add up to the opening's.

#### Scenario: Window with glazing bars

- **WHEN** a window's design has a frame and a 3 × 2 grid of panes
- **THEN** the `IfcWindow` has six glass panels plus frame and bar boxes, and their areas add up to the opening's

#### Scenario: External sill

- **WHEN** a wall window has an external sill
- **THEN** its `IfcWindow` body contains the sill board, and the panes, frame and bars do not overlap it

#### Scenario: No sill

- **WHEN** a wall window has `externalSill: false`
- **THEN** its `IfcWindow` body has no sill board

#### Scenario: Arched window pieces

- **WHEN** an arched window has a multi-column, multi-row design
- **THEN** its head panes and bars are arc-clipped profiles, the frame head follows the arc, and the pane, frame and bar areas add up to the arched opening's area without overlap

### Requirement: A covering is open wherever its wall is

A covering SHALL be open wherever the wall has an opening or a recess through its face, following
the opening's footprint on that face, so a window or door, splayed or not, is not covered. An arched
window's covering hole and head return SHALL follow the arc, so the cladding is open exactly over the
curved void.

#### Scenario: A recess is not covered over

- **WHEN** a recess is cut into the covered face
- **THEN** the covering is open over the recess

#### Scenario: An arched window is not covered over

- **WHEN** an arched window is cut into a covered face
- **THEN** the covering's hole top edge and head return follow the arc, leaving no cladding across the curved void's shoulders

## ADDED Requirements

### Requirement: Arched window heads

An arched window's void and filling SHALL be built from its elevation profile by a rotated extrusion
across the wall (as a pitched wall's body is), the head a true circular arc in a composite curve
profile. `IfcWindow.OverallHeight` SHALL be the height to the apex. An arched window instance's
`PartitioningType` SHALL be `USERDEFINED`; its shared component type keeps the design-based
partitioning. A window without `arch` SHALL be written exactly as before.

#### Scenario: Height to the apex

- **WHEN** an arched window of total height `h` is exported
- **THEN** `IfcWindow.OverallHeight` is `h`, the height to the apex

#### Scenario: Arched partitioning is per instance

- **WHEN** an arched window and a square window share one component
- **THEN** the arched instance's `PartitioningType` is `USERDEFINED` while the type and the square instance keep the design's partitioning

#### Scenario: A square-headed window is unchanged

- **WHEN** a window has no `arch`
- **THEN** its void and filling are written exactly as before, byte-identical
