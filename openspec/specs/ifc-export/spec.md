# ifc-export Specification

## Purpose

Writing the validated model to IFC4 (STEP) with web-ifc (`src/ifc/writer.ts`), deterministically,
so other IFC tools see the same building the model describes. IFC is only ever produced by this
writer.

## Requirements

### Requirement: Written from the JSON contract

The IFC SHALL be written from the validated model: the model's export after its JSON round-trip and
schema parse, which is the same value written to `out/<name>.building.json`. It SHALL NOT be
written from the raw TypeScript export.

#### Scenario: Build order

- **WHEN** `build` runs
- **THEN** the JSON and the IFC are both produced from the validated model, and the JSON file is written before the IFC

### Requirement: Spatial structure and units

The file SHALL nest `IfcProject` → `IfcSite` → `IfcBuilding` → `IfcBuildingStorey`. Each storey's
`Elevation` SHALL be the storey elevation. Walls, slabs, doors, windows, railings, furnishings,
dormers, beams, trusses, gutters and downpipes SHALL be contained in their storey, and spaces SHALL
be aggregated under it. Units SHALL be mm for length, m² for area, m³ for volume and radians for
plane angle.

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

#### Scenario: Storey with a beam

- **WHEN** a storey has a beam
- **THEN** its `IfcBeam` is contained in its `IfcBuildingStorey`

#### Scenario: Storey with a truss

- **WHEN** a storey has a truss
- **THEN** its `IfcElementAssembly` is contained in its `IfcBuildingStorey`, and its members are
  aggregated under the assembly

#### Scenario: Storey with a gutter

- **WHEN** a storey has a gutter
- **THEN** its `IfcPipeSegment` is contained in its `IfcBuildingStorey`

#### Scenario: Storey with a downpipe

- **WHEN** a storey has a downpipe
- **THEN** its `IfcPipeSegment` is contained in its `IfcBuildingStorey`, even if the pipe reaches
  above or below that storey

### Requirement: Element names and tags

Every element's `Tag` SHALL be its model id, and its `Name` SHALL be the model name, falling back to
the id. A dormer's derived parts SHALL carry the dormer's id as `Tag`, and their `Name` SHALL be a
derived part name such as `dormer-attic front`, so every part names one model element. A truss's
derived members SHALL carry the truss's id as `Tag`, and their `Name` SHALL be a derived member name
such as `truss-attic start chord`. A gutter and a downpipe SHALL each be one `IfcPipeSegment`
carrying its id as `Tag`. A chimney SHALL be one `IfcChimney` carrying its id as `Tag`. A canopy
SHALL be one `IfcCovering` carrying its id as `Tag`. A surround SHALL be one `IfcCovering`
(`MOLDING`) carrying its id as `Tag`.

#### Scenario: Unnamed wall

- **WHEN** a wall has no `name`
- **THEN** its `IfcWall` `Name` is the wall id

#### Scenario: Dormer parts

- **WHEN** a dormer has id `dormer-attic`
- **THEN** its front wall, cheeks, roof and window all have `Tag` `dormer-attic`, and each has its
  own derived `Name` and GlobalId

#### Scenario: Truss members

- **WHEN** a truss has id `truss-attic`
- **THEN** its two top chords and its collar all have `Tag` `truss-attic`, and each has its own
  derived `Name` and GlobalId

#### Scenario: Gutter identity

- **WHEN** a gutter has id `gutter-front` and no name
- **THEN** its `IfcPipeSegment` has `Tag` `gutter-front` and `Name` `gutter-front`

#### Scenario: Chimney identity

- **WHEN** a chimney has id `chimney-end` and no name
- **THEN** its `IfcChimney` has `Tag` `chimney-end` and `Name` `chimney-end`

#### Scenario: Canopy identity

- **WHEN** a canopy has id `canopy-front` and no name
- **THEN** its `IfcCovering` has `Tag` `canopy-front` and `Name` `canopy-front`

#### Scenario: Surround identity

- **WHEN** a surround has id `surround-front` and no name
- **THEN** its `IfcCovering` has `Tag` `surround-front` and `Name` `surround-front`

### Requirement: Walls and openings

A wall SHALL be an `IfcWall` (`NOTDEFINED`) with an `Axis` polyline and an extruded `Body`, placed
by its start, direction and justification. Each opening SHALL be an `IfcOpeningElement` that voids
its wall, and its box SHALL extend 10 mm past each wall face. A window with a reveal SHALL be voided
by its plan outline extruded up its height, its splayed jambs continued 10 mm past the face.

#### Scenario: Opening cut

- **WHEN** a wall has a window
- **THEN** an `IfcOpeningElement` voids the wall and the window fills that opening

#### Scenario: Splayed opening cut

- **WHEN** a window has a 45° reveal on its wall's left face
- **THEN** its `IfcOpeningElement` is square from the right face to the middle of the wall and widens at 45° on both jambs to the left face

#### Scenario: Window without a reveal is unchanged

- **WHEN** a window has no reveal
- **THEN** its `IfcOpeningElement` is still a rectangle profile, the window's width by the wall's thickness plus 10 mm each side, extruded up its height

#### Scenario: Flat wall body

- **WHEN** a wall has a `height` and no `profile`
- **THEN** its `Body` is a rectangle profile of its length by its thickness, extruded up its height

#### Scenario: Gable wall body

- **WHEN** a wall has a `profile` top edge rising from eaves to a ridge and back
- **THEN** its `Body` is the closed side profile under that edge, extruded across the wall's thickness, so its top follows the roof line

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

### Requirement: Doorways

A doorway (`doorway: true`) SHALL NOT have a filling: only the `IfcOpeningElement` and
`IfcRelVoidsElement` are written, with no `IfcDoor` or `IfcRelFillsElement`. The opening SHALL
carry the doorway's id as `Tag` and its name as `Name`. A doorway with a `sillHeight` above 0 SHALL
void its wall from that height, and a gutter or downpipe that names it as `outletId` SHALL NOT be
written as filling it.

#### Scenario: Doorway

- **WHEN** a door has `doorway: true`
- **THEN** its wall is voided and no IfcDoor or IfcRelFillsElement is written

#### Scenario: Hole above the floor

- **WHEN** a doorway has `sillHeight: 450` and `height: 100`
- **THEN** its `IfcOpeningElement` voids the wall from 450 mm to 550 mm above the floor and no
  `IfcDoor` or `IfcRelFillsElement` is written

#### Scenario: Hole named by a gutter

- **WHEN** a gutter has `outletId` naming a doorway
- **THEN** the doorway is written as before and no relationship to the gutter is added

### Requirement: Windows

A window SHALL fill its opening with an `IfcWindow`: one 50 mm glass panel per pane, plus a 70 mm
deep box for each frame piece and glazing bar. These pieces SHALL NOT overlap. A window with an
external sill SHALL also carry the board described in _External window sills_.

#### Scenario: Window with glazing bars

- **WHEN** a window's design has a frame and a 3 × 2 grid of panes
- **THEN** the `IfcWindow` has six glass panels plus frame and bar boxes, and their areas add up to the opening's

#### Scenario: External sill

- **WHEN** a wall window has an external sill
- **THEN** its `IfcWindow` body contains the sill board, and the panes, frame and bars do not overlap it

#### Scenario: No sill

- **WHEN** a wall window has `externalSill: false`
- **THEN** its `IfcWindow` body has no sill board

### Requirement: Slabs and spaces

A slab SHALL be an `IfcSlab` (`FLOOR`): its outline extruded down from `elevationOffset` by its
thickness. A room SHALL be an `IfcSpace` (`INTERNAL`) with only a 2D `FootPrint`, because rooms have
no height yet. Its `Name` SHALL be the room id and its `LongName` the room name.

#### Scenario: Room in IFC

- **WHEN** a model has room `room-living` named "Living room"
- **THEN** the IFC has an `IfcSpace` with `Name` `room-living`, `LongName` "Living room" and a footprint but no body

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

### Requirement: Deterministic GlobalIds

Every GlobalId SHALL be a UUIDv5 compressed to IFC's 22-character form. The UUID SHALL be made from
the namespace `ccd47317-e750-4598-9af4-4e20a6f6deca` and a key:

- for an element or component, its id;
- for an entity with no id of its own, a derived key such as `<id>#opening`, `<id>#voids`, `<id>#fills`, `<storey>#contains`, `<storey>#spaces`, `<parent>#aggregates`, `<component>#instances` or `<project>#types`.

#### Scenario: Element moved

- **WHEN** a wall is moved or resized but keeps its id
- **THEN** its GlobalId is unchanged

#### Scenario: Element renamed

- **WHEN** a wall's id changes
- **THEN** its GlobalId changes

### Requirement: Byte-identical output

The same model SHALL always give a byte-identical IFC file. The header timestamp SHALL be
`1970-01-01T00:00:00` and the authorization `'none'`.

#### Scenario: Two builds

- **WHEN** the same model is built twice
- **THEN** the two IFC files are byte-identical

### Requirement: Display colours

Walls, slabs, doors, glazing, frames and bars, window sills, stair flights and stair landings,
ground slabs, paving slabs, grass slabs, soil slabs, railings, roof planes, beams, truss members,
gutters, downpipes, chimneys, canopies and surrounds SHALL carry `IfcStyledItem` surface colours. The colours
only help tell elements apart and have no building meaning. The sill, stair, ground, paving, grass,
soil, railing, roof, structure, drainage, chimney, canopy, surround, doorPvc and doorPvcPanel colours SHALL
each be at least 0.02 away in RGB distance from every other entry in `STYLES`, so the viewer's
`styleOf` recognises them as themselves rather than as a wall or a slab and applies the right
presentation for their entry.

#### Scenario: Viewer colours

- **WHEN** the IFC is opened in any viewer
- **THEN** walls, slabs, doors and glazing appear in distinct colours

#### Scenario: Sill colour

- **WHEN** the IFC is opened in any viewer
- **THEN** window sills appear white, like the window frames, distinct from walls, slabs, doors
  and glazing, and the viewer can still tell a sill from a frame

#### Scenario: Stair colours

- **WHEN** the IFC is opened in any viewer
- **THEN** stair flights and landings appear in a colour distinct from walls, slabs, doors and glazing

#### Scenario: Stair material is not recognised as a wall or slab

- **WHEN** the viewer's plan style looks for the wall and slab colours among a stair's material
- **THEN** it finds neither, so the classifier leaves the stair material alone instead of painting its tops charcoal or discarding them (the readability recolour is a separate shader, see `ifc-viewer`)

#### Scenario: Railing colour

- **WHEN** the IFC is opened in any viewer
- **THEN** railings appear in a colour distinct from walls, slabs, doors, glazing, stairs and ground

#### Scenario: Railing material is not recognised as a wall or slab

- **WHEN** the viewer's plan style looks for the wall and slab colours among a railing's material
- **THEN** it finds neither, so the classifier leaves the railing material alone

#### Scenario: Paving colour

- **WHEN** the IFC is opened in any viewer
- **THEN** paving slabs appear in a paving colour distinct from walls, concrete slabs, ground, doors and glazing

#### Scenario: Paving material is recognised as itself

- **WHEN** the viewer's plan style looks for the wall and slab colours among a paving slab's material
- **THEN** it finds neither, so it does not mistake the paving for a wall or a concrete slab, and discards its upward faces like any other slab's

#### Scenario: Grass colour

- **WHEN** the IFC is opened in any viewer
- **THEN** grass slabs appear in a grass colour distinct from walls, concrete slabs, ground, paving, stairs, doors and glazing

#### Scenario: Grass material is recognised as itself

- **WHEN** the viewer's plan style looks for the wall and slab colours among a grass slab's material
- **THEN** it finds neither, so it does not mistake the grass for a wall, a stair or a concrete slab, and discards its upward faces like any other slab's

#### Scenario: Soil colour

- **WHEN** the IFC is opened in any viewer
- **THEN** soil slabs appear in an earth-brown colour distinct from walls, concrete slabs, ground, paving, grass, stairs, doors and glazing

#### Scenario: Soil material is recognised as itself

- **WHEN** the viewer's plan style looks for the wall and slab colours among a soil slab's material
- **THEN** it finds neither, so it does not mistake the soil for a wall, a door or a concrete slab, and discards its upward faces like any other slab's

#### Scenario: Roof colour

- **WHEN** the IFC is opened in any viewer
- **THEN** roof planes appear in a colour distinct from walls, slabs, doors, glazing, stairs, ground
  and railings

#### Scenario: Roof material is not recognised as a wall or slab

- **WHEN** the viewer's plan style looks for the wall and slab colours among a roof plane's material
- **THEN** it finds neither, so the classifier neither paints the roof's upward faces charcoal nor
  discards them

#### Scenario: Structure colour

- **WHEN** the IFC is opened in any viewer
- **THEN** beams and trusses appear in a structure colour distinct from walls, slabs, doors,
  glazing, stairs, ground, railings and roof planes

#### Scenario: Structure material is not recognised as a wall or slab

- **WHEN** the viewer's plan style looks for the wall and slab colours among a beam's or truss's
  material
- **THEN** it finds neither, so the classifier leaves the structural material alone

#### Scenario: Sill material is not recognised as a wall or slab

- **WHEN** the viewer's plan style looks for the wall and slab colours among a sill's material
- **THEN** it finds neither, so the classifier leaves the sill alone

#### Scenario: Drainage colour

- **WHEN** the IFC is opened in any viewer
- **THEN** gutters and downpipes appear in a drainage colour distinct from walls, slabs, doors,
  glazing, stairs, ground, railings, roof planes, beams and trusses

#### Scenario: Drainage material is not recognised as a wall or slab

- **WHEN** the viewer's plan style looks for the wall and slab colours among a gutter's or
  downpipe's material
- **THEN** it finds neither, so the classifier leaves the drainage material alone

#### Scenario: Chimney colour

- **WHEN** the IFC is opened in any viewer
- **THEN** chimneys appear in a chimney colour distinct from walls, slabs, doors, glazing, stairs,
  ground, railings, roof planes, beams, trusses, gutters and downpipes

#### Scenario: Chimney material is not recognised as a wall or slab

- **WHEN** the viewer's plan style looks for the wall and slab colours among a chimney's material
- **THEN** it finds neither, so the classifier leaves the chimney material alone

#### Scenario: Canopy colour

- **WHEN** the IFC is opened in any viewer
- **THEN** canopies appear in a canopy colour distinct from walls, slabs, doors, glazing, stairs,
  ground, railings, roof planes, beams, trusses, gutters, downpipes and chimneys

#### Scenario: Canopy material is not recognised as a wall or slab

- **WHEN** the viewer's plan style looks for the wall and slab colours among a canopy's material
- **THEN** it finds neither, so the classifier leaves the canopy material alone

#### Scenario: Surround colour

- **WHEN** the IFC is opened in any viewer
- **THEN** surrounds appear in a surround colour distinct from walls, slabs, doors, glazing, stairs,
  ground, railings, roof planes, beams, trusses, gutters, downpipes, chimneys and canopies

#### Scenario: Surround material is not recognised as a wall or slab

- **WHEN** the viewer's plan style looks for the wall and slab colours among a surround's material
- **THEN** it finds neither, so the classifier leaves the surround material alone

#### Scenario: PVC door colour

- **WHEN** the IFC is opened in any viewer
- **THEN** PVC doors appear in a colour distinct from wooden doors, frames and sills

#### Scenario: PVC door material is recognised as itself

- **WHEN** the viewer looks for a displayed colour among a PVC door's material
- **THEN** it finds `doorPvc` or `doorPvcPanel`, so the blueprint draws the door as itself rather than as an unknown material

### Requirement: Ground display colour

A slab whose material is `ground` SHALL carry the `ground` entry's surface colour, one whose
material is `paving` SHALL carry the `paving` entry's surface colour, one whose material is `grass`
SHALL carry the `grass` entry's surface colour, and one whose material is `soil` SHALL carry the
`soil` entry's surface colour; a concrete slab SHALL keep the existing slab colour.

#### Scenario: Ground slab colour

- **WHEN** a model has a slab with `material: "ground"`
- **THEN** the IFC gives it the ground display colour, distinct from concrete slabs

#### Scenario: Paving slab colour

- **WHEN** a model has a slab with `material: "paving"`
- **THEN** the IFC gives it the paving display colour, distinct from concrete slabs and ground

#### Scenario: Grass slab colour

- **WHEN** a model has a slab with `material: "grass"`
- **THEN** the IFC gives it the grass display colour, distinct from concrete slabs, ground and paving

#### Scenario: Soil slab colour

- **WHEN** a model has a slab with `material: "soil"`
- **THEN** the IFC gives it the soil display colour, distinct from concrete slabs, ground, paving and grass

#### Scenario: Concrete slab unchanged

- **WHEN** a slab omits `material`
- **THEN** its display colour is the existing slab colour, byte-identical to before this change

### Requirement: Stair container and flights

A stair SHALL be an `IfcStair` contained in its storey, with a `PredefinedType` derived from the
turning angle between consecutive flights' plan directions, except a stair that has a winder; the
_Winding stair type_ requirement decides that case. Each flight SHALL be an `IfcStairFlight` with
`NumberOfRisers`, `NumberOfTreads` (risers minus one), `RiserHeight`, `TreadLength` and a stepped
body. These are the IFC4 names: IFC2x3 called them `ShapeType` and `NumberOfRiser`, and IFC4 rejects
both spellings.

#### Scenario: Half-turn stair

- **WHEN** a stair has two flights separated by a 180° landing
- **THEN** its `IfcStair` has `PredefinedType` `HALF_TURN_STAIR` and one `IfcStairFlight` per flight

#### Scenario: Straight stair

- **WHEN** a stair has one straight flight, no landing and no winder
- **THEN** its `IfcStair` has `PredefinedType` `STRAIGHT_RUN_STAIR`

#### Scenario: Two flights that do not turn

- **WHEN** a stair's two flights run in the same direction, with a landing between them
- **THEN** its `IfcStair` has `PredefinedType` `TWO_STRAIGHT_RUN_STAIR`

#### Scenario: Quarter turn

- **WHEN** a stair's two flights turn through 90°
- **THEN** its `IfcStair` has `PredefinedType` `QUARTER_TURN_STAIR`

#### Scenario: Turning angle matches no arrangement

- **WHEN** a stair's two flights turn through 45°
- **THEN** its `IfcStair` has `PredefinedType` `NOTDEFINED`

#### Scenario: Flight attributes

- **WHEN** a flight has 8 risers and a 1865 mm run
- **THEN** its `IfcStairFlight` has `NumberOfRisers` 8, `NumberOfTreads` 7, and derived `RiserHeight` and `TreadLength`

### Requirement: Stair landings

Each landing SHALL be an `IfcSlab` with `PredefinedType` `LANDING` and a body extruded downwards
from the landing level by its thickness.

#### Scenario: Half landing

- **WHEN** a stair has a landing between two flights
- **THEN** the IFC has an `IfcSlab` with `PredefinedType` `LANDING` at the cumulative height of the lower flight

### Requirement: Stair decomposition

Flights, landings and winders SHALL be aggregated under their `IfcStair` with `IfcRelAggregates`.
The `IfcStair` itself SHALL have no body, so the stair geometry is counted once through its parts.

#### Scenario: One aggregate

- **WHEN** a stair has two flights and one landing
- **THEN** one `IfcRelAggregates` links the `IfcStair` to both flights and the landing, and the `IfcStair` has no `Representation`

#### Scenario: Winder aggregate

- **WHEN** a stair has a winder and a flight
- **THEN** one `IfcRelAggregates` links the `IfcStair` to both, and the `IfcStair` has no `Representation`

### Requirement: Railings

A railing SHALL be an `IfcRailing` in its storey. Its `PredefinedType` SHALL be `HANDRAIL` when
wall-mounted or its effective bases differ (an omitted base is 0), and `GUARDRAIL` when
free-standing with equal bases. Its body SHALL be the swept top rail, whose top surface is
`height` above the walking surface, plus posts when free-standing and no posts when wall-mounted,
all in the railing colour.

#### Scenario: Sloped handrail

- **WHEN** a railing's end base is above its start base
- **THEN** its `IfcRailing` has `PredefinedType` `HANDRAIL` and its rail rises from start to end

#### Scenario: Level guardrail

- **WHEN** a free-standing railing omits both bases
- **THEN** its `IfcRailing` has `PredefinedType` `GUARDRAIL` and its rail is level

#### Scenario: Rail and posts

- **WHEN** a free-standing railing is 2000 mm long with a 900 mm height
- **THEN** its body contains one top rail and posts at both ends and at intervals no greater than 160 mm, in the railing display colour

#### Scenario: Wall-mounted handrail

- **WHEN** a railing has `mounting: "wall"`
- **THEN** its `IfcRailing` has `PredefinedType` `HANDRAIL` and its body contains the top rail only, with no posts, even when its bases are equal

#### Scenario: Oriented rail

- **WHEN** a railing's bases differ
- **THEN** its rail solid's axis runs along the 3D rail line and its extrusion depth is the 3D length

### Requirement: Stair winders

A winder SHALL be an `IfcStairFlight` with `PredefinedType` `WINDER`, `NumberOfRisers` and
`NumberOfTreads` both equal to its risers, the stair's `RiserHeight` and no `TreadLength`, because its
treads have no single length. Its body SHALL be one solid per tread, in the stair's colour. An
opening winder's tread k SHALL be a solid rising k risers above the winder's base. A closing
winder's tread k SHALL be a solid rising k risers above one riser below its base, so its top is at
k−1 risers above the base.

#### Scenario: Winder attributes

- **WHEN** a winder has 3 risers
- **THEN** its `IfcStairFlight` has `PredefinedType` `WINDER`, `NumberOfRisers` 3, `NumberOfTreads` 3 and no `TreadLength`

#### Scenario: One solid per tread

- **WHEN** an opening winder has 3 risers
- **THEN** its body has three solids, the k-th rising k risers above the winder's base

#### Scenario: Closing winder solids

- **WHEN** a closing winder with 3 risers has its base at 1365 mm
- **THEN** its body has three solids, rising from 1170 mm to 1365 mm, 1560 mm and 1755 mm

#### Scenario: Winder colour

- **WHEN** a winder is written
- **THEN** it has the same IFC colour as the stair's flights, so the viewer presents it as a stair

#### Scenario: Winder passes IFC validation

- **WHEN** a model with a winder is built
- **THEN** the IfcOpenShell validation, with the IFC4 where-rules, reports no finding against the winder

### Requirement: Winding stair type

A stair whose segments are one winder and one flight, with the winder at either end, SHALL have the
`IfcStair` `PredefinedType` `QUARTER_WINDING_STAIR` when the winder turns through 90°, within 1°. A
stair of a winder, one flight and a second winder SHALL have `TWO_QUARTER_WINDING_STAIR` when both
winders turn through 90°, within 1°. Any other stair with a winder SHALL be `NOTDEFINED`.

#### Scenario: Quarter winding stair

- **WHEN** a stair is a winder that turns through 90° followed by one flight
- **THEN** its `IfcStair` has `PredefinedType` `QUARTER_WINDING_STAIR`

#### Scenario: Closing quarter winding stair

- **WHEN** a stair is one flight followed by a winder that turns through 90°
- **THEN** its `IfcStair` has `PredefinedType` `QUARTER_WINDING_STAIR`

#### Scenario: Two quarter winding stair

- **WHEN** a stair is a 90° winder, one flight and a second 90° winder
- **THEN** its `IfcStair` has `PredefinedType` `TWO_QUARTER_WINDING_STAIR`

#### Scenario: Winding stair turning through another angle

- **WHEN** a stair is a winder that turns through 120° followed by one flight
- **THEN** its `IfcStair` has `PredefinedType` `NOTDEFINED`

#### Scenario: One of two winders turns through another angle

- **WHEN** a stair is a 90° winder, one flight and a winder that turns through 120°
- **THEN** its `IfcStair` has `PredefinedType` `NOTDEFINED`

#### Scenario: Winding stair that goes on to turn again

- **WHEN** a stair is a 90° winder, a flight, a landing and a second flight
- **THEN** its `IfcStair` has `PredefinedType` `NOTDEFINED`

#### Scenario: Turn within tolerance

- **WHEN** a winder's outline turns through 89.5°
- **THEN** a stair of that winder and one flight has `PredefinedType` `QUARTER_WINDING_STAIR`

### Requirement: Roof container

Each roof SHALL be an `IfcRoof` contained in its storey, with `Tag` = its id and `Name` = its name or
id, and with no `Representation`. Its `PredefinedType` SHALL be `FLAT_ROOF` when every plane has
pitch 0, `SHED_ROOF` when it has a single plane with a non-zero pitch, and `NOTDEFINED` otherwise.

#### Scenario: Mono-pitch roof

- **WHEN** a roof has one plane at 15°
- **THEN** its `IfcRoof` has `PredefinedType` `SHED_ROOF`

#### Scenario: Flat roof

- **WHEN** a roof's only plane has pitch 0
- **THEN** its `IfcRoof` has `PredefinedType` `FLAT_ROOF`

### Requirement: Roof decomposition

Each roof plane SHALL be an `IfcSlab` with `PredefinedType` `ROOF`, `Tag` = its id and `Name` = its
id. One `IfcRelAggregates` per roof SHALL link the `IfcRoof` to its planes, so the roof's geometry
is counted once, through its planes.

#### Scenario: Gable roof

- **WHEN** a roof has two pitched planes
- **THEN** the IFC has one `IfcRoof` with `PredefinedType` `NOTDEFINED` and no `Representation`, two
  `IfcSlab` `ROOF` elements, and one `IfcRelAggregates` linking them

### Requirement: Roof plane frame

A roof plane's body SHALL be a Body/SweptSolid `IfcExtrudedAreaSolid` positioned in the plane's
underside. Its origin SHALL be the eaves line's start at `eavesHeight`, with local X along the eaves,
local Y up the slope and local Z the upward normal. Its profile SHALL be the outline mapped into
that frame, so its uphill dimensions are true slope lengths.

#### Scenario: Plane axes

- **WHEN** a plane has eaves along plan +y and a 35° pitch
- **THEN** the solid's local X is along +y, and its local Z is tilted 35° from vertical towards the
  slope's downhill side

### Requirement: Roof plane sweep

A roof plane's solid SHALL be extruded along global +Z, expressed in its local frame, by
`thickness / cos(pitch)`. Its edges SHALL therefore be plumb, and two planes sharing an outline
edge SHALL share a vertical face along it.

#### Scenario: Extrusion direction and depth

- **WHEN** a plane is 200 mm thick at a 35° pitch
- **THEN** its solid's extrusion direction is global +Z, and its depth is 200 / cos(35°) mm

#### Scenario: Ridge without a gap

- **WHEN** a gable roof's two planes share a ridge edge at equal heights and thicknesses
- **THEN** their top surfaces meet along the ridge line, with no gap or overlap between the solids

### Requirement: Furnishings

A furniture furnishing SHALL be an `IfcFurniture` and a sanitary furnishing an `IfcSanitaryTerminal`,
each contained in its storey with `Tag` = id and `Name` = name or id. Its body SHALL be one solid per
part, placed at `at` and turned by `rotation`, with its base at the storey elevation plus
`elevationOffset`.

#### Scenario: Furniture class

- **WHEN** a model has a `sofa` furnishing
- **THEN** the IFC has an `IfcFurniture` with that id as its tag, contained in the sofa's storey

#### Scenario: Sanitary class

- **WHEN** a model has a `bath` furnishing
- **THEN** the IFC has an `IfcSanitaryTerminal` with `PredefinedType` `BATH`, contained in its storey

#### Scenario: Body from parts

- **WHEN** a chair is exported
- **THEN** its body has one extruded solid for each of its derived parts, not one block

#### Scenario: Placement and rotation

- **WHEN** a table at (3000, 2000) with `rotation: 90` and `elevationOffset: 0` is exported on a storey at 3100 mm
- **THEN** its body stands on z = 3100 mm and its local x axis points along plan +y

#### Scenario: Raised furnishing

- **WHEN** a shelf has `elevationOffset: 900`
- **THEN** its lowest part starts 900 mm above the storey elevation

### Requirement: Furnishing footprint

Each furnishing SHALL also carry a `FootPrint` representation: a closed 2D curve of its overall
footprint, placed with the furnishing.

#### Scenario: Footprint outline

- **WHEN** a 1500 by 800 mm table is exported
- **THEN** it has a `FootPrint` representation whose outline is a 1500 by 800 mm rectangle in the table's placement

#### Scenario: Body unchanged

- **WHEN** a furnishing has a footprint representation
- **THEN** its `Body` representation is still the swept solids of its parts

### Requirement: Furnishing types

Each kind used in a model SHALL be written once as an `IfcFurnitureType` or `IfcSanitaryTerminalType`,
related to every furnishing of that kind with `IfcRelDefinesByType` and declared by the project. A
kind no furnishing uses SHALL NOT be written.

#### Scenario: One type per kind

- **WHEN** a model has three `chair` furnishings and one `bed`
- **THEN** the IFC has one `IfcFurnitureType` related to all three chairs and one related to the bed

#### Scenario: Unused kind

- **WHEN** a model has no `shelf` furnishing
- **THEN** the IFC has no `IfcFurnitureType` with `PredefinedType` `SHELF`

#### Scenario: Type ids are stable

- **WHEN** the same model is built twice
- **THEN** every furnishing type has the same GlobalId both times

### Requirement: Furnishing predefined types

A furnishing's `PredefinedType` SHALL be its kind's IFC value, on its element and on its type. `bed`, `chair`, `desk`,
`file-cabinet`, `shelf`, `sofa` and `table` SHALL map to `BED`, `CHAIR`, `DESK`, `FILECABINET`,
`SHELF`, `SOFA` and `TABLE`; `bath`, `shower`, `sink`, `toilet` and `wash-basin` to `BATH`, `SHOWER`,
`SINK`, `TOILETPAN` and `WASHHANDBASIN`.

#### Scenario: Furniture mapping

- **WHEN** a model has a `file-cabinet` furnishing
- **THEN** its `IfcFurniture` and its `IfcFurnitureType` both have `PredefinedType` `FILECABINET`

#### Scenario: Toilet maps to toilet pan

- **WHEN** a model has a `toilet` furnishing
- **THEN** its sanitary type and element have `PredefinedType` `TOILETPAN`

#### Scenario: Wash basin mapping

- **WHEN** a model has a `wash-basin` furnishing
- **THEN** its sanitary type and element have `PredefinedType` `WASHHANDBASIN`

### Requirement: Furnishing display colours

Furniture parts and sanitary parts SHALL each carry an `IfcStyledItem` surface colour, the two
colours differing from each other and each at least 0.02 away in RGB distance from every other entry
in `STYLES`, so the viewer's `styleOf` recognises each as itself and never as a wall or a slab.

#### Scenario: Furniture and fittings differ

- **WHEN** the IFC is opened in any viewer
- **THEN** a sofa and a bath appear in different colours, each distinct from walls, slabs, doors, glazing, stairs, ground and railings

#### Scenario: Furnishing material is not recognised as a wall or slab

- **WHEN** the viewer's plan style looks for the wall and slab colours among a furnishing's material
- **THEN** it finds neither, so the classifier leaves the furnishing material alone

### Requirement: No furnishings, no furnishing entities

A model with no furnishings SHALL produce no furnishing elements, furnishing types or furnishing
style items, so its IFC is exactly what the other element types alone give.

#### Scenario: Unfurnished model

- **WHEN** a model with no `furnishings` is exported
- **THEN** its IFC has no `IfcFurniture`, no `IfcSanitaryTerminal`, no `IfcFurnitureType` and no `IfcSanitaryTerminalType`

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

### Requirement: Dormer container and parts

A dormer SHALL be an `IfcBuildingElementProxy` (`USERDEFINED`) contained in its storey, with `Tag`
its id, its name or id as `Name`, and no body. It SHALL aggregate a front wall and two cheeks
(`IfcWall`), a dormer roof (`IfcSlab` `ROOF`), and a window (`IfcWindow` `WINDOW`) filling an
opening in the front wall; it SHALL NOT write a back wall. Each part SHALL carry the dormer's id as
`Tag` and a derived GlobalId.

#### Scenario: Gabled dormer parts

- **WHEN** a gabled dormer is exported
- **THEN** its proxy aggregates three `IfcWall`s, one `IfcSlab` `ROOF` and one `IfcWindow`
  `WINDOW`, with one `IfcRelAggregates`

#### Scenario: Open rear

- **WHEN** a dormer is exported
- **THEN** it has no back wall; its host opening ends where the dormer roof meets the host plane's
  top surface

#### Scenario: Gabled dormer roof meets the host roof

- **WHEN** a gabled dormer is exported
- **THEN** its dormer roof is one `IfcSlab` `ROOF` with two extruded solids, one per side. Each
  lies on its side's slope from the eave to the ridge and is extruded vertically by
  `roofThickness / cos(pitch)`, and runs back from the front face until its top surface meets the
  host plane's top surface. Its ridge runs on into the host roof, its back edges are the valleys,
  and nothing is open above the host roof behind the dormer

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

### Requirement: Beam export

A beam SHALL be an `IfcBeam` (`BEAM`) contained in its storey, with `Tag` its id and `Name` its
name or id. Its body SHALL be a prism from the top-face line: a side profile whose top edge runs
from `startTop` at `start` to `endTop` at `end`, whose bottom edge is `depth` square to it, and
whose ends are plumb, extruded `width` across the run and centred on the plan line. It SHALL carry
the structure colour.

#### Scenario: Level beam body

- **WHEN** a level beam is exported
- **THEN** its body is a rectangular prism `width` across and `depth` deep, with its top face at
  the stored height

#### Scenario: Sloped beam body

- **WHEN** a beam rises from `startTop` to `endTop`
- **THEN** its top face follows that rise and its bottom face is `depth` square to it

#### Scenario: Beam identity

- **WHEN** a beam has id `beam-attic` and no name
- **THEN** its `IfcBeam` has `Tag` `beam-attic`, `Name` `beam-attic`, and `PredefinedType` `BEAM`

### Requirement: Truss assembly

A truss SHALL be an `IfcElementAssembly` (`TRUSS`) contained in its storey, with `Tag` its id, its
name or id as `Name`, and no body. It SHALL aggregate two top-chord `IfcMember`s (`RAFTER`) and one
collar `IfcMember` (`COLLAR`). Each member SHALL carry the truss's id as `Tag`, a derived GlobalId
and a derived `Name`, and the structure colour.

#### Scenario: Truss parts

- **WHEN** a truss is exported
- **THEN** its assembly aggregates two top-chord `IfcMember`s and one collar `IfcMember`, with one
  `IfcRelAggregates`

#### Scenario: Assembly has no body

- **WHEN** a truss is exported
- **THEN** its `IfcElementAssembly` has no representation, and its geometry is counted once through
  its members

#### Scenario: Member predefined types

- **WHEN** a truss is exported
- **THEN** its top chords use `RAFTER` and its collar uses `COLLAR`

### Requirement: External window sills

A window's external sill SHALL be one board in its `IfcWindow` body: 60 mm proud of the outer wall
face, 30 mm thick, embedded 20 mm, its top 1 mm below the opening's bottom, spanning the opening's
width at that face plus a 50 mm horn each side, in the `sill` colour. It SHALL NOT overlap the panes, frame or bars. A dormer
window's board SHALL sit on its front wall's outer face, the face at the front wall's local Z = 0,
and end 20 mm inside the wall.

#### Scenario: Sill dimensions

- **WHEN** a 1200 mm wide wall window has an external sill
- **THEN** its board is 1300 mm along the wall (the opening plus a 50 mm horn each side), 80 mm across it (20 mm embedded plus 60 mm proud)
  and 30 mm high, with its top 1 mm below the opening's bottom, so it does not share a plane with the
  wall's own sill face

#### Scenario: Dormer window sill

- **WHEN** a dormer window has an external sill
- **THEN** its board sits on the front wall's outer face, with the same dimensions, 60 mm proud of
  that face and 20 mm into the wall, and its top 1 mm below the window's `sillHeight`

#### Scenario: Dormer window low on its wall

- **WHEN** a dormer window's `sillHeight` is under 30 mm
- **THEN** its board is still written with the same dimensions, its underside below the front wall's base

### Requirement: Sill side inference

The outside face SHALL be the wall face without a room: a room on one side means the other face is
outside, no room on either side means the wall's right face, and rooms on both sides means no sill.

#### Scenario: Outside inferred from a room

- **WHEN** a wall window has a room on only one side of its wall
- **THEN** its sill board is on the other face

#### Scenario: No room modelled

- **WHEN** a wall window's wall has no room on either side
- **THEN** its sill board is on the wall's right face

#### Scenario: Splayed outside face

- **WHEN** a wall window's reveal splays to the outside face
- **THEN** its sill board spans the opening's widened extent at that face

#### Scenario: Internal window

- **WHEN** a wall window has a room on both sides of its wall
- **THEN** it has no sill board

### Requirement: Window sill property set

Every wall window and dormer window SHALL carry `Pset_WindowCommon` with the boolean property
`HasSillExternal`, TRUE when the sill board is written and FALSE otherwise, linked to the window by
`IfcRelDefinesByProperties`. Windows with the same value SHALL share one property set and one
relationship, each with a GlobalId derived from that value, and a set no window uses SHALL NOT be
written. A roof window SHALL NOT carry the property set.

#### Scenario: Sill property true

- **WHEN** a wall window's sill board is written
- **THEN** its `Pset_WindowCommon` has `HasSillExternal` TRUE

#### Scenario: Sill property false

- **WHEN** a window has `externalSill: false`
- **THEN** its `Pset_WindowCommon` has `HasSillExternal` FALSE and its body has no board

#### Scenario: Internal window property

- **WHEN** a wall window has rooms on both sides and no sill is written
- **THEN** its `Pset_WindowCommon` has `HasSillExternal` FALSE

#### Scenario: Roof window has no property set

- **WHEN** a roof window is exported
- **THEN** it has no `Pset_WindowCommon` and no sill board

#### Scenario: Shared property set

- **WHEN** a model has three windows with a sill board and one with `externalSill: false`
- **THEN** it has two `Pset_WindowCommon` sets, one TRUE linked to the three and one FALSE linked to the one

#### Scenario: Unused property set

- **WHEN** every window has a sill board
- **THEN** no FALSE property set is written

#### Scenario: Deterministic property set

- **WHEN** the same model is exported twice
- **THEN** its property sets and their `IfcRelDefinesByProperties` have the same GlobalIds both times

### Requirement: Default window frame pieces

A window whose design does not specify a frame SHALL be written with the 50 mm default frame: the
same four 70 mm deep frame boxes in the frame colour as a design's own frame, and glass panels
reduced to what is inside it. The frame, bars and panels SHALL NOT overlap and their areas SHALL add
up to the opening's. Roof windows and dormer windows SHALL follow the same rule in their own
frames.

#### Scenario: Window with no component

- **WHEN** a 900 × 1200 window has no component
- **THEN** its `IfcWindow` has one glass panel 800 × 1100 and four frame boxes, and their areas add up to 900 × 1200

#### Scenario: Round-trip

- **WHEN** a model with frameless windows is built
- **THEN** the round-trip volume check passes, expecting the default frame

### Requirement: Ground level in the IFC

The `IfcBuilding` SHALL carry the building's ground level as `ElevationOfTerrain`, in the file's
length unit. When the model omits `groundLevel`, the value SHALL be 0.

#### Scenario: Ground level written

- **WHEN** the building has `groundLevel: -450`
- **THEN** the `IfcBuilding`'s `ElevationOfTerrain` is -450 mm

#### Scenario: Default ground level

- **WHEN** the building omits `groundLevel`
- **THEN** the `IfcBuilding`'s `ElevationOfTerrain` is 0 mm

### Requirement: Storey above-ground flag

Every `IfcBuildingStorey` SHALL carry `AboveGround` in a `Pset_BuildingStoreyCommon` property set. A
storey whose floor is at or above the ground level SHALL be `TRUE`. Otherwise, a storey whose
highest element reaches no higher than the ground level SHALL be `FALSE`, and any other storey SHALL
be `UNKNOWN`, meaning partly above ground.

#### Scenario: Storey at ground level

- **WHEN** the ground level is -450 mm and a storey's floor is at -450 mm
- **THEN** its `AboveGround` is `TRUE`, however little rises above its floor

#### Scenario: Storey fully below ground

- **WHEN** the ground level is 0 mm and a storey's floor is at -2800 mm and nothing on it reaches higher than -300 mm
- **THEN** its `AboveGround` is `FALSE`

#### Scenario: Storey partly above ground

- **WHEN** the ground level is -450 mm and a storey's floor is at -2800 mm and its walls reach -200 mm
- **THEN** its `AboveGround` is `UNKNOWN`

#### Scenario: Storey above the ground floor

- **WHEN** a storey's floor is above the ground level
- **THEN** its `AboveGround` is `TRUE`

#### Scenario: Model without a ground level

- **WHEN** the model omits `groundLevel` and every storey's floor is at or above 0 mm
- **THEN** every storey's `AboveGround` is `TRUE`

### Requirement: Derived ground

The IFC SHALL contain one `IfcGeographicElement` of type `TERRAIN`, named Ground and tagged
`ground-level`, in the `IfcSite`: a slab 100 mm thick whose top is at the ground level, covering
the building's plan extent and a margin beyond it on every side, in the `terrain` display colour, a
light grey 10% transparent. The margin SHALL be at least 5 m, and SHALL also cover the longest
shadow the viewer can draw from the building: the tallest point above the ground level divided by
the tangent of the sun's lowest elevation (20°), plus 2 m, so a low sun's shadow falls on the
ground rather than past its edge. It SHALL be derived from the model, not authored, and absent for
a model with nothing to size it by.

#### Scenario: Ground at the ground level

- **WHEN** the building has `groundLevel: -600`
- **THEN** the `TERRAIN` element's top face is at -600 mm and it extends 100 mm below that

#### Scenario: Deterministic

- **WHEN** the same model is built twice
- **THEN** the `TERRAIN` element is identical, with a GlobalId derived from the building's id

#### Scenario: A tall building's ground

- **WHEN** the building's tallest point stands 9 m above the ground level
- **THEN** the ground extends at least 25 m beyond the building's plan extent on every side, so the
  shadow at the sun's lowest elevation lands on it

#### Scenario: Nothing to size it by

- **WHEN** a model has no walls, slabs, rooms, railings, beams, trusses, gutters, downpipes, furnishings or roofs
- **THEN** the IFC has no `TERRAIN` element

### Requirement: Ground has a hole for the building

The ground SHALL have a hole wherever a storey's walls, rooms or non-ground slabs stand, so it does
not cover a storey below the ground level. It SHALL also have a hole over a slab whose top is below
the ground level, whatever its material, so a sunken area is not covered. A courtyard open to the
sky at the ground level SHALL be ground, and a slab with `material: "ground"` whose top is at or
above the ground level SHALL NOT make a hole.

#### Scenario: Hole for the building

- **WHEN** the model has a basement below the ground level
- **THEN** the `TERRAIN` element has a hole where the building stands, so it does not cover the basement

#### Scenario: Courtyard

- **WHEN** the building's footprint surrounds a courtyard open to the sky at the ground level
- **THEN** the courtyard is covered by the `TERRAIN` element

#### Scenario: Sunken courtyard

- **WHEN** a courtyard open to the sky has a floor slab whose top is below the ground level
- **THEN** the `TERRAIN` element has a hole over the courtyard, so the sunken courtyard is visible

#### Scenario: Ground slab left out of the footprint

- **WHEN** a storey has a slab with `material: "ground"` whose top is at or above the ground level
- **THEN** that slab does not make a hole in the `TERRAIN` element

#### Scenario: Sunken slab

- **WHEN** a storey has a slab whose top is below the ground level, whatever its material
- **THEN** the `TERRAIN` element has a hole over that slab, so the sunken area is visible

### Requirement: Gutter export

A gutter SHALL be an `IfcPipeSegment` with `PredefinedType` `GUTTER`, contained in its storey, with
`Tag` its id and `Name` its name or id. Its body SHALL be the gutter section extruded along its run:
a U with a floor and two sides, open at the top, outside `width` by `depth`, each wall `thickness`
thick, centred on the plan line, running from `startBase` at `start` to `endBase` at `end`. It SHALL
carry the drainage colour. A gutter's `outletId` SHALL NOT change what is written.

#### Scenario: Level gutter body

- **WHEN** a level gutter is exported
- **THEN** its body is an open channel of the stated section, its underside at the stored height,
  and its floor `thickness` above that

#### Scenario: Gutter with a fall

- **WHEN** a gutter's `endBase` is lower than its `startBase`
- **THEN** its body follows that fall, its underside lower at `end` than at `start`

#### Scenario: Gutter identity

- **WHEN** a gutter has id `gutter-front` and no name
- **THEN** its `IfcPipeSegment` has `Tag` `gutter-front`, `Name` `gutter-front`, and
  `PredefinedType` `GUTTER`

### Requirement: Downpipe export

A downpipe SHALL be an `IfcPipeSegment` with `PredefinedType` `RIGIDSEGMENT`, contained in its
storey, with `Tag` its id and `Name` its name or id. Its body SHALL be a hollow circle of outside
`diameter` and wall `thickness`, extruded vertically from `bottom` to `top` at its plan point. It
SHALL carry the drainage colour. A downpipe's `outletId` SHALL NOT change what is written.

#### Scenario: Downpipe body

- **WHEN** a downpipe from 4800 mm down to 0 mm, 68 mm across with a 2 mm wall, is exported
- **THEN** its body is a hollow tube 4800 mm long, 68 mm across outside, standing on the stored
  plan point

#### Scenario: Downpipe below its storey

- **WHEN** a downpipe has a negative `bottom`
- **THEN** its tube starts below its storey's floor and is still contained in that storey

#### Scenario: Downpipe identity

- **WHEN** a downpipe has id `downpipe-front` and no name
- **THEN** its `IfcPipeSegment` has `Tag` `downpipe-front`, `Name` `downpipe-front`, and
  `PredefinedType` `RIGIDSEGMENT`

### Requirement: Recesses become blind voids

A recess SHALL be written as an `IfcOpeningElement` with `PredefinedType` `RECESS`, voiding its host
wall through `IfcRelVoidsElement`, and SHALL have no `IfcRelFillsElement`. Its body SHALL be a box in
the wall's coordinates, from `offsetAlongWall` for `width`, from the host face inward by `depth`
and from `sillHeight` for `height`, extended slightly beyond the face so the cut is clean. It SHALL carry the recess's id as its `Tag`, and its GlobalId SHALL come from that id, so it is stable.

#### Scenario: Recess in a wall

- **WHEN** a model has one recess on a wall
- **THEN** the IFC has one `IfcOpeningElement` `RECESS` related to that wall by `IfcRelVoidsElement`, and nothing fills it

#### Scenario: Wall is one wall

- **WHEN** a wall has two recesses
- **THEN** the IFC has one `IfcWall` for it, and its mesh has the two pockets in it

#### Scenario: Blind

- **WHEN** a wall 450 mm thick has a recess 200 mm deep
- **THEN** the wall's mesh still has material across the full 450 mm behind the recess's back face

#### Scenario: Stable GlobalId

- **WHEN** the model is built twice, or the recess's width changes
- **THEN** the recess's GlobalId is the same each time

#### Scenario: No recesses

- **WHEN** a model has no recesses
- **THEN** its IFC is byte-identical to what it was before recesses existed

### Requirement: A covered wall is written with an IfcCovering

For each wall with a `covering`, the IFC SHALL contain one `IfcCovering` of predefined type
`CLADDING`, related to the wall by `IfcRelCoversBldgElements`, in the wall's storey. Its body SHALL
lie outside the named face of the wall, as thick as the covering says, and as long and high as
the wall's face. It SHALL carry an `IfcSurfaceStyle` in the covering's colour.

#### Scenario: The covering is written once per covered wall

- **WHEN** two walls are covered and one is not
- **THEN** the IFC has two coverings, each related to its own wall

### Requirement: A covering is open wherever its wall is

A covering SHALL be open wherever the wall has an opening or a recess through its face, following
the opening's footprint on that face, so a window or door, splayed or not, is not covered.

#### Scenario: A recess is not covered over

- **WHEN** a recess is cut into the covered face
- **THEN** the covering is open over the recess

### Requirement: A covering is identified apart from its wall

A covering SHALL carry a Tag of its own, and a GlobalId derived from its wall's id, so a rebuild
gives the same ones and its geometry is never counted as its wall's.

#### Scenario: A covered wall has a cladding

- **WHEN** a model with one covered wall is built
- **THEN** the IFC has one `IfcCovering` with predefined type `CLADDING`, related to that wall and carrying the colour given

#### Scenario: A covering has its own identity

- **WHEN** a covered model is built twice
- **THEN** each covering has a Tag of its own and the same GlobalId both times

#### Scenario: A splayed window is cut at its splay

- **WHEN** a covered wall has a window splayed toward the covered face
- **THEN** the covering's opening on that face is the splayed width

#### Scenario: Openings stay open

- **WHEN** a covered wall has a window
- **THEN** the covering has no material across the window's opening on the covered face

#### Scenario: An uncovered model has no coverings

- **WHEN** no wall has a `covering`
- **THEN** the IFC contains no `IfcCovering`

#### Scenario: The covering round-trips

- **WHEN** a model with coverings is built
- **THEN** the round-trip check and the IfcOpenShell checks pass, the wall's volume is unchanged by its covering, and the covering's volume matches its expected volume

#### Scenario: A covering that covers a window fails the check

- **WHEN** a covering's volume is larger than its face's area less the openings, times its thickness
- **THEN** the round-trip check reports it

### Requirement: Chimney export

A chimney SHALL be an `IfcChimney`, contained in its storey, with `Tag` its id and `Name` its name
or id. Its body SHALL be its plan footprint — the run by its `thickness`, on the side its
`justification` names — extruded vertically from `bottom` to `top`, less any cap. A `cap` SHALL be
a further solid in the same body representation and placement: the footprint grown by its
`projection` on every side, its upper face at `top`. Each pot SHALL be a solid circle of its
`diameter`, `height` high, standing on `top`, evenly spaced along the run. Every solid SHALL carry
the chimney colour, so the whole stack is one element.

#### Scenario: Chimney body

- **WHEN** a chimney 1200 mm long and 600 mm thick, from −2400 mm up to 5500 mm, is exported
- **THEN** its body is a rectangular prism of those dimensions, starting below its storey's floor
  and ending above it

#### Scenario: Capped chimney

- **WHEN** a chimney has a cap 150 mm deep projecting 75 mm
- **THEN** its body stops 150 mm below `top` and the cap is a second solid, 150 mm wider than the
  body on each side, reaching `top`

#### Scenario: Chimney pots

- **WHEN** a chimney has two 200 mm pots 400 mm high
- **THEN** two solid circles rise from `top` to `top` + 400 mm, one at a quarter and one at three
  quarters of the run, all in the same `IfcChimney`

#### Scenario: Justified chimney

- **WHEN** a chimney's `justification` is `left`
- **THEN** its body lies to the left of the run looking from `start` to `end`

#### Scenario: Chimney below its storey

- **WHEN** a chimney has a negative `bottom`
- **THEN** its body starts below its storey's floor and is still contained in that storey

#### Scenario: Chimney identity

- **WHEN** a chimney has id `chimney-end` and no name
- **THEN** its `IfcChimney` has `Tag` `chimney-end` and `Name` `chimney-end`

### Requirement: Solid stair flights

A stair flight MAY set `solid`. A solid flight's `IfcStairFlight` body SHALL be filled under its treads,
straight down to the flight's base, instead of the stepped top over a tapered soffit that a flight has
without it. A flight that omits `solid` SHALL be written exactly as before, and the round-trip SHALL expect
a solid flight's volume to be its filled profile's area times its width.

#### Scenario: Solid flight

- **WHEN** a flight of three risers with a going of 10 and a riser of 5 sets `solid`
- **THEN** its side profile is the two steps down to the base, an area of 150, with no soffit

#### Scenario: Flight without the flag

- **WHEN** a flight omits `solid`
- **THEN** its profile is the stepped top over the tapered soffit it has always had

### Requirement: Wall material display colours

A wall with a `material` SHALL carry an `IfcStyledItem` surface colour of its own `STYLES` entry
(`stone`, `brick` or `timber`), flat or pitched. The three entries SHALL be appended after every
existing entry, each at least 0.02 away in RGB distance from every other entry, so the viewer
recognises them as themselves. A wall without a material SHALL keep the wall colour.

#### Scenario: A stone wall is its own colour

- **WHEN** a model with a stone wall, a timber wall and an unmarked wall is built
- **THEN** the IFC styles the stone wall in the stone colour, the timber wall in the timber colour, and the unmarked wall in the wall colour

#### Scenario: A pitched material wall keeps its material

- **WHEN** a wall with a profile top edge has `material: "stone"`
- **THEN** its IFC surface style is the stone colour

#### Scenario: The new colours are recognised as themselves

- **WHEN** the viewer's `styleOf` looks up each of the three colours
- **THEN** it finds `stone`, `brick` and `timber` respectively, not a wall or any other kind

#### Scenario: Existing class numbers are unchanged

- **WHEN** the three entries are appended
- **THEN** every existing entry keeps its position in `STYLES`, so the blueprint and measured class numbers are unchanged

#### Scenario: An unmarked model is unchanged

- **WHEN** no wall has a `material`
- **THEN** the IFC's wall colours are exactly as before

### Requirement: Canopy export

A canopy SHALL be an `IfcCovering` with `PredefinedType` ROOFING, contained in its storey, with
`Tag` its id and `Name` its name or id, and related to its host wall by `IfcRelCoversBldgElements`.
Its body SHALL be the board's plan rectangle — its run along the wall by its `projection`, standing
out from its `face` — extruded up from `bottom` by `depth`, plus one console solid per corbel: its
side elevation (a vertical back against the wall, a horizontal top at `bottom`, a short vertical
front and a straight chamfer back to the wall at `bottom − drop`) extruded across its `width`, one
inset from each end of the board. The board and the corbels SHALL embed 20 mm into the wall so no
face is coincident with the wall's. Every solid SHALL carry the canopy colour, so the whole hood is
one element.

#### Scenario: Canopy body

- **WHEN** a canopy 1500 mm wide, projecting 250 mm, 200 mm deep, with its underside at 2700 mm, is
  exported
- **THEN** its body is a rectangular prism of those dimensions standing out from its wall's face,
  embedded 20 mm into it

#### Scenario: Canopy with corbels

- **WHEN** a canopy has `corbels: { width: 120, drop: 450, projection: 200, inset: 40 }`
- **THEN** two console solids hang below the board, one 40 mm from each end, each 120 mm wide,
  450 mm deep and standing out 200 mm, all in the same `IfcCovering`

#### Scenario: Canopy without corbels

- **WHEN** a canopy omits `corbels`
- **THEN** its body is the board alone

#### Scenario: Canopy covers its wall

- **WHEN** a canopy on wall `wall-front` is exported
- **THEN** an `IfcRelCoversBldgElements` relates `wall-front` to the canopy's `IfcCovering`

#### Scenario: Canopy identity

- **WHEN** a canopy has id `canopy-front` and no name
- **THEN** its `IfcCovering` has `Tag` `canopy-front` and `Name` `canopy-front`

### Requirement: Surround export

A surround SHALL be an `IfcCovering` with `PredefinedType` MOLDING, contained in its storey, with
`Tag` its id and `Name` its name or id, and related to its host wall by `IfcRelCoversBldgElements`.
Its body SHALL be the band's boxes from `src/shared/geometry/surround.ts`: two jambs from
`sillHeight` up by `height`, a head across the outer run above them, and a bottom band across the
outer run below `sillHeight` only when `sillHeight` is above 0. Each box SHALL span from 20 mm
inside the wall face to `proud` out from it. Every solid SHALL carry the surround colour, so the
whole band is one element.

#### Scenario: Door surround body

- **WHEN** a surround 1000 mm wide and 2600 mm high from the floor, 200 mm band and 20 mm proud, is
  exported
- **THEN** its body is two jamb boxes and one head box, no bottom band, standing 20 mm proud of the
  wall face and embedded 20 mm into it

#### Scenario: Window surround body

- **WHEN** a surround has a positive `sillHeight`
- **THEN** its body adds a bottom band across the outer run below `sillHeight`

#### Scenario: Surround covers its wall

- **WHEN** a surround on wall `wall-front` is exported
- **THEN** an `IfcRelCoversBldgElements` relates `wall-front` to the surround's `IfcCovering`

#### Scenario: Surround identity

- **WHEN** a surround has id `surround-front` and no name
- **THEN** its `IfcCovering` has `Tag` `surround-front`, `Name` `surround-front` and
  `PredefinedType` MOLDING

### Requirement: Door leaf position in the IFC

A door's `IfcDoor` SHALL be placed across its wall at the middle of the wall's thickness, unless the
door sets `leafAt`. Then it SHALL be placed so that its body's face is `setback` back
from the named face. The body is 70 mm deep for a door whose design has a frame, and the 50 mm leaf alone
without one. The door's opening SHALL still cut the wall's full thickness.

#### Scenario: A shutter behind the opening

- **WHEN** a rolling door with a framed design in a 450 mm wall sets `leafAt: { face: "left" }`
- **THEN** its `IfcDoor` is placed 35 mm inside the wall's left face, and the opening cuts all
  450 mm

#### Scenario: No leaf position

- **WHEN** a door has no `leafAt`
- **THEN** its `IfcDoor` is placed at the middle of its wall, as before
