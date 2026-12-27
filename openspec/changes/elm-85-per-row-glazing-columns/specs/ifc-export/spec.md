## MODIFIED Requirements

### Requirement: Components as types

Each door component SHALL be an `IfcDoorType` (`DOOR`, operation `NOTDEFINED`). Each window
component SHALL be an `IfcWindowType` whose `PartitioningType` follows its glazing grid: the
single-grid enum names and an `NxM grid` label when every row shares one column count (always
so without `rowColumns`), else `USERDEFINED` listing the rows' pane counts bottom to top; its
instances SHALL carry the same value. A window component's `PredefinedType` SHALL be `SKYLIGHT`
when it is used by at least one roof window and by no wall window or dormer window, and `WINDOW`
otherwise. Types SHALL carry the component name and id, be declared in the project and be linked to
their openings.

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

#### Scenario: Design shared with a dormer window

- **WHEN** a window component is used by a roof window and a dormer window, and by no wall window
- **THEN** its `IfcWindowType` is `WINDOW`, and the roof window's `IfcWindow` is still `SKYLIGHT`

#### Scenario: Per-row columns

- **WHEN** a window component's glazing has two rows whose `rowColumns` hold three then four panes
- **THEN** its `IfcWindowType` and instances use `USERDEFINED` with `UserDefinedPartitioningType`
  "3/4 panes per row"
