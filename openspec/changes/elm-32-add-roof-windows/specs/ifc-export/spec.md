## MODIFIED Requirements

### Requirement: Components as types

Each door component SHALL be an `IfcDoorType` (`DOOR`, operation `NOTDEFINED`). Each window
component SHALL be an `IfcWindowType` whose `PartitioningType` follows its glazing grid; its
instances SHALL carry the same value. A window component's `PredefinedType` SHALL be `SKYLIGHT`
when it is used by at least one roof window and by no wall window, and `WINDOW` otherwise. Types
SHALL carry the component name and id, be declared in the project and be linked to their openings.

#### Scenario: Shared design

- **WHEN** two windows of different sizes name the same window component
- **THEN** both are instances of one `IfcWindowType`

#### Scenario: Glazed front window

- **WHEN** a window component has three columns and two rows of panes
- **THEN** its `IfcWindowType` and instances use `USERDEFINED` with `UserDefinedPartitioningType` "3x2 grid"

#### Scenario: Two-pane window

- **WHEN** a window component has two columns and one row of panes
- **THEN** its `IfcWindowType` and instances use `DOUBLE_PANEL_VERTICAL`

#### Scenario: Two rows of panes

- **WHEN** a window component has one column and two rows of panes
- **THEN** its `IfcWindowType` and instances use `DOUBLE_PANEL_HORIZONTAL`

#### Scenario: Three panes in a row

- **WHEN** a window component has three columns and one row of panes
- **THEN** its `IfcWindowType` and instances use `TRIPLE_PANEL_VERTICAL`

#### Scenario: Three panes in a column

- **WHEN** a window component has one column and three rows of panes
- **THEN** its `IfcWindowType` and instances use `TRIPLE_PANEL_HORIZONTAL`

#### Scenario: Plain window

- **WHEN** a window component has no glazing
- **THEN** its `IfcWindowType` and instances use `SINGLE_PANEL`

#### Scenario: Roof window design

- **WHEN** a window component is used only by roof windows
- **THEN** its `IfcWindowType` is `SKYLIGHT`

#### Scenario: Design shared by a wall window

- **WHEN** a window component is used by a roof window and a wall window
- **THEN** its `IfcWindowType` is `WINDOW`, and the roof window's `IfcWindow` is still `SKYLIGHT`

## ADDED Requirements

### Requirement: Roof window openings

Each roof window SHALL be an `IfcOpeningElement` (`OPENING`) that voids its roof plane's `IfcSlab`
through an `IfcRelVoidsElement`. The opening SHALL be placed in the plane's frame at
(`offsetAlongEaves`, `offsetUpSlope`, 0), and its body SHALL be a `width` × `height` rectangle
extruded along the plane's normal, square to the slope, from 10 mm below the underside to 10 mm
above the top surface. The opening's GlobalId SHALL derive from the roof window's id, as a wall
opening's does.

#### Scenario: Roof cut

- **WHEN** a roof plane has a roof window
- **THEN** an `IfcOpeningElement` voids that plane's `IfcSlab`, and the roof window fills it

#### Scenario: Cut square to the slope

- **WHEN** a roof window sits on a 45° plane
- **THEN** its opening's extrusion direction is the plane frame's Z (the upward normal), not global Z

### Requirement: Roof windows

A roof window SHALL fill its opening with an `IfcWindow` whose `PredefinedType` is `SKYLIGHT`, its
`OverallWidth` the `width` and its `OverallHeight` the `height` up the slope. The `IfcWindow` SHALL
be contained in its storey, as a wall window is.

#### Scenario: Velux-style window

- **WHEN** a 780 × 980 roof window uses a design with a 60 mm frame and one pane
- **THEN** its `IfcWindow` is `SKYLIGHT`, 780 wide and 980 high, with one glass panel and four
  frame boxes lying in the slope

### Requirement: Roof window body

A roof window's body SHALL be the same 50 mm glass panels and 70 mm frame and bar boxes as a wall
window of that size and design, laid in the slope: across along the eaves, up along the slope, and
depth along the normal. The frame's outer face SHALL be flush with the plane's top surface.

#### Scenario: Flush with the roof

- **WHEN** a roof window sits on a 200 mm plane
- **THEN** its frame's outer face lies in the plane's top surface, 200 mm above the underside
  along the normal
