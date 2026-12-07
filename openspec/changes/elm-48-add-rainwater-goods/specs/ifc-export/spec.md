# Spec Delta

## MODIFIED Requirements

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
carrying its id as `Tag`.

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

### Requirement: Display colours

Walls, slabs, doors, glazing, frames and bars, window sills, stair flights and stair landings,
ground slabs, railings, roof planes, beams, truss members, gutters and downpipes SHALL carry
`IfcStyledItem` surface colours. The colours only help tell elements apart and have no building
meaning. The sill, stair, ground, railing, roof, structure and drainage colours SHALL each be at
least 0.02 away in RGB distance from every other entry in `STYLES`, so the viewer's `styleOf`
recognises them as themselves rather than as a wall or a slab and patching their upward faces.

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

## ADDED Requirements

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
