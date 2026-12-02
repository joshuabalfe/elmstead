# Spec Delta

## MODIFIED Requirements

### Requirement: Spatial structure and units

The file SHALL nest `IfcProject` → `IfcSite` → `IfcBuilding` → `IfcBuildingStorey`. Each storey's
`Elevation` SHALL be the storey elevation. Walls, slabs, doors, windows, railings, furnishings and
dormers SHALL be contained in their storey, and spaces SHALL be aggregated under it. Units SHALL be
mm for length, m² for area, m³ for volume and radians for plane angle.

#### Scenario: Storey contents

- **WHEN** a storey has walls, openings, slabs and rooms
- **THEN** its walls, slabs, doors and windows are contained in its `IfcBuildingStorey`, and its rooms are `IfcSpace`s aggregated under it

#### Scenario: Storey with a railing

- **WHEN** a storey has a railing
- **THEN** its `IfcRailing` is contained in its `IfcBuildingStorey`

#### Scenario: Storey with a furnishing

- **WHEN** a storey has a furnishing
- **THEN** its `IfcFurniture` or `IfcSanitaryTerminal` is contained in its `IfcBuildingStorey`

#### Scenario: Storey with a dormer

- **WHEN** a storey has a dormer
- **THEN** its `IfcBuildingElementProxy` is contained in its `IfcBuildingStorey`, and its parts are
  aggregated under the proxy

### Requirement: Element names and tags

Every element's `Tag` SHALL be its model id, and its `Name` SHALL be the model name, falling back to
the id. A dormer's derived parts SHALL carry the dormer's id as `Tag`, and their `Name` SHALL be a
derived part name such as `dormer-attic front`, so every part names one model element.

#### Scenario: Unnamed wall

- **WHEN** a wall has no `name`
- **THEN** its `IfcWall` `Name` is the wall id

#### Scenario: Dormer parts

- **WHEN** a dormer has id `dormer-attic`
- **THEN** its front wall, cheeks, back wall, roof and window all have `Tag` `dormer-attic`, and
  each has its own derived `Name` and GlobalId

### Requirement: Components as types

Each door component SHALL be an `IfcDoorType` (`DOOR`, operation `NOTDEFINED`). Each window
component SHALL be an `IfcWindowType` whose `PartitioningType` follows its glazing grid; its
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

## ADDED Requirements

### Requirement: Dormer container and parts

A dormer SHALL be an `IfcBuildingElementProxy` (`USERDEFINED`) contained in its storey, with `Tag`
its id, its name or id as `Name`, and no body. It SHALL aggregate a front wall, two cheeks and a
back wall (`IfcWall`), a dormer roof (`IfcSlab` `ROOF`), and a window (`IfcWindow` `WINDOW`)
filling an opening in the front wall. Each part SHALL carry the dormer's id as `Tag` and a derived
GlobalId.

#### Scenario: Gabled dormer parts

- **WHEN** a gabled dormer is exported
- **THEN** its proxy aggregates four `IfcWall`s, one `IfcSlab` `ROOF` and one `IfcWindow`
  `WINDOW`, with one `IfcRelAggregates`

#### Scenario: Back wall

- **WHEN** a dormer is exported
- **THEN** its back wall is an `IfcWall` standing on the host plane's top surface at the dormer's
  back face, with a `Name` derived from the dormer id

#### Scenario: Shed dormer roof

- **WHEN** a shed dormer is exported
- **THEN** its dormer roof is one `IfcSlab` `ROOF` whose body is the shed cross-section extruded
  vertically by `roofThickness / cos(pitch)`, so its front and back faces are plumb

#### Scenario: Window fills its opening

- **WHEN** a dormer window is exported
- **THEN** an `IfcOpeningElement` voids the front wall, and the `IfcWindow` fills it

#### Scenario: Part GlobalIds

- **WHEN** the same dormer is exported twice
- **THEN** each part's GlobalId is the same both times, derived from the dormer's id and the part's
  name

#### Scenario: Dormer colours

- **WHEN** the IFC is opened in any viewer
- **THEN** the dormer's walls (front, cheeks and back) use the wall colour, its roof the roof
  colour, and its window the glazing and frame colours, with no new style

### Requirement: Dormer opening in the host roof

Each dormer SHALL cut its host plane with an `IfcOpeningElement` (`OPENING`) that voids the plane's
`IfcSlab` through an `IfcRelVoidsElement`. The opening SHALL be the `width` × `depth` rectangle in
the plane's frame from `offsetUpSlope`, square to the slope, and SHALL have no filling. Its
GlobalId SHALL derive from the dormer's id.

#### Scenario: Host void

- **WHEN** a dormer sits on a roof plane
- **THEN** an `IfcOpeningElement` voids that plane's `IfcSlab`, and no `IfcRelFillsElement` names it

#### Scenario: Cut square to the slope

- **WHEN** a dormer sits on a 45° plane
- **THEN** its opening's extrusion direction is the plane frame's Z (the upward normal), not global Z
