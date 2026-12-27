## MODIFIED Requirements

### Requirement: Doors

A door that is not a doorway SHALL fill its opening with an `IfcDoor`. A door whose design has
glazing SHALL have a glazed leaf: stiles and a head rail `railWidth` wide (100 mm without it) and
bars `barWidth` wide, all
50 mm deep and in the design's framing colour (`door` for a wood door, `doorPvc` for a pvc one); a
solid lower leaf up to the glazing's `solidHeight` (default the rail width); and glass panes 20 mm deep,
centred in the leaf and glazing-coloured, in the grid the design's columns, rows and bar width
give. The framing and panes SHALL tile the leaf. A sliding door whose design has glazing SHALL
have one leaf per glazing column: the columns' ratios share the leaf space with no bars between
leaves, and each leaf carries its own stiles, head rail, solid lower leaf and glass grid — the
rows, each row dividing by its `rowColumns` entry where present, else by `columns` on a
non-sliding door or a single pane on a sliding leaf — so adjacent leaves meet stile to stile; if
any leaf is too small for its glass the whole door SHALL be one 50 mm panel in the design's
framing colour. Every other internal door SHALL have a four-panel
leaf: a framework of stiles, rails and muntins 100 mm wide and 50 mm deep, and one 20 mm deep panel
in each of two columns by two rows, centred in the framework's depth. The framework of a four-panel
leaf SHALL use the design's framing colour and its panels the design's panel colour (`doorPanel`
for wood, `doorPvcPanel` for pvc). Every other door's leaf SHALL be one 50 mm panel in the design's
framing colour. The framework, panels and panes SHALL NOT overlap, and their areas SHALL add up to
the leaf's. The panels SHALL be clear of every other style colour. A door is internal when, level
with the middle of the door, a room of its storey contains the point 100 mm beyond each face of
its wall. A door whose leaf is less than three rail widths wide or high SHALL NOT be panelled. A
glazed leaf too small for its stiles and bars SHALL be one 50 mm panel in the design's framing
colour. A rolling door's leaf SHALL be a slatted curtain: horizontal slats 50 mm deep in the design's
framing colour on a 100 mm pitch, bottom to top: the leaf holds floor(height / 100) slats, each
but the top one 90 mm high with a 10 mm groove 20 mm deep in the design's panel colour above it,
and the top slat taking what is left (100 mm up to just under 200 mm) with no groove above it — a leaf under one pitch high is a single slat, and a leaf its frame
fills has none; the slats and grooves SHALL
tile the leaf, and a design's frame is the curtain's guides and head. A door's `OperationType`
SHALL be `ROLLINGUP` when it rolls, `DOUBLE_DOOR_SLIDING` when it slides with more than one leaf, `SLIDING_TO_LEFT` when a single leaf slides, else `SINGLE_SWING_LEFT` or
`SINGLE_SWING_RIGHT`, following the IFC4 convention of looking from the side it opens towards. A
door that is not a doorway and has no `swing` SHALL use `{ hinge: start, side: left }`.

#### Scenario: Door handing

- **WHEN** a door is viewed from the side it opens towards and its hinge is on the viewer's left
- **THEN** it is written as `SINGLE_SWING_LEFT`

#### Scenario: Internal door

- **WHEN** a door's wall has a room on each side of it
- **THEN** the `IfcDoor` has four 20 mm panels, recessed 15 mm from each face of the 50 mm framework, and its leaf area adds up to the panels plus the framework

#### Scenario: External door

- **WHEN** a door's wall has a room on only one side
- **THEN** the `IfcDoor`'s leaf is one 50 mm panel

#### Scenario: Wall with no room beside it

- **WHEN** a door's wall has no room on either side
- **THEN** the `IfcDoor`'s leaf is one 50 mm panel

#### Scenario: Door too small for its panels

- **WHEN** an internal door's leaf is 250 mm wide
- **THEN** the `IfcDoor`'s leaf is one 50 mm panel

#### Scenario: Glazed door

- **WHEN** a door's design has glazing
- **THEN** the `IfcDoor` has 50 mm deep stiles, head rail and bars in the design's framing colour, a solid lower leaf, and 20 mm deep glass panes divided by the bars, the panes carry the glazing colour, and the pieces tile the leaf

#### Scenario: Glazed door too small for its glass

- **WHEN** a glazed door's leaf is 250 mm wide
- **THEN** the `IfcDoor`'s leaf is one 50 mm panel in the design's framing colour

#### Scenario: Slim framework

- **WHEN** a glazed door's design has `railWidth: 50`
- **THEN** its stiles and head rail are 50 mm wide and the panes fill what is left, tiling the leaf

#### Scenario: Door without glazing

- **WHEN** a door's design has no glazing
- **THEN** its leaf is the four-panel leaf of an internal door or one 50 mm panel, as before

#### Scenario: PVC door

- **WHEN** a door's design has `material: "pvc"`
- **THEN** its leaf framing and bars carry `doorPvc`, and any recessed panels carry `doorPvcPanel`

#### Scenario: Wood door unchanged

- **WHEN** a door's design omits `material` or has `material: "wood"`
- **THEN** its leaf carries the existing `door` and `doorPanel` colours

#### Scenario: Sliding door's leaves

- **WHEN** a sliding door's design has four equal glazing columns and one row
- **THEN** the `IfcDoor` has four leaves abutting stile to stile, each with its own stiles, head
  rail, solid lower leaf and one glass pane, and the pieces tile the leaf space

#### Scenario: Sliding leaf's own grid

- **WHEN** a sliding door's design has four equal columns, `rows: [1, 1]` and
  `rowColumns: [[1, 1], [1, 1]]`
- **THEN** each leaf has four panes in two columns and two rows with a vertical and a horizontal
  bar of `barWidth`, and the pieces tile the leaf space

#### Scenario: Sliding door operation

- **WHEN** a door has `sliding: true`
- **THEN** its `IfcDoor` `OperationType` is `DOUBLE_DOOR_SLIDING` (a set of leaves) or
  `SLIDING_TO_LEFT` (one leaf), whatever its wall's rooms

#### Scenario: Rolling door's curtain

- **WHEN** a door 3000 × 2200 with `rolling: true` uses a design with a 60 mm frame
- **THEN** its `IfcDoor` leaf is 2880 × 2140: 21 slats and 20 grooves, bottom to top, twenty
  slats 90 mm high each with a 10 mm groove above, then a 140 mm top slat; the slats are 50 mm
  deep in the framing colour, the grooves 20 mm deep in the panel colour, the pieces tile the leaf
  and there is no glass

#### Scenario: Rolling door operation

- **WHEN** a door has `rolling: true`
- **THEN** its `IfcDoor` `OperationType` is `ROLLINGUP`, whatever its wall's rooms

### Requirement: Components as types

Each door component SHALL be an `IfcDoorType` (`DOOR`, operation `ROLLINGUP` when every door using it rolls, `DOUBLE_DOOR_SLIDING` or
`SLIDING_TO_LEFT` when every door using it slides, by its leaf count, else `NOTDEFINED`). Each window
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

#### Scenario: Wholly sliding component

- **WHEN** every door naming a door component has `sliding: true`
- **THEN** its `IfcDoorType` operation is `DOUBLE_DOOR_SLIDING` (a set of leaves) or
  `SLIDING_TO_LEFT` (one leaf)

#### Scenario: Wholly rolling component

- **WHEN** every door naming a door component has `rolling: true`
- **THEN** its `IfcDoorType` operation is `ROLLINGUP`

#### Scenario: Component shared by a rolling and a hinged door

- **WHEN** a door component is used by a rolling door and a hinged one
- **THEN** its `IfcDoorType` operation is `NOTDEFINED`, and each `IfcDoor` keeps its own
