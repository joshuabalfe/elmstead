# Spec Delta

## MODIFIED Requirements

### Requirement: Spatial structure and units

The file SHALL nest `IfcProject` → `IfcSite` → `IfcBuilding` → `IfcBuildingStorey`. Each storey's
`Elevation` SHALL be the storey elevation. Walls, slabs, doors, windows, railings, furnishings,
dormers, beams and trusses SHALL be contained in their storey, and spaces SHALL be aggregated under
it. Units SHALL be mm for length, m² for area, m³ for volume and radians for plane angle.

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

### Requirement: Element names and tags

Every element's `Tag` SHALL be its model id, and its `Name` SHALL be the model name, falling back to
the id. A dormer's derived parts SHALL carry the dormer's id as `Tag`, and their `Name` SHALL be a
derived part name such as `dormer-attic front`, so every part names one model element. A truss's
derived members SHALL carry the truss's id as `Tag`, and their `Name` SHALL be a derived member name
such as `truss-attic start chord`.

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

### Requirement: Display colours

Walls, slabs, doors, glazing, frames and bars, stair flights and stair landings, ground slabs,
railings, roof planes, beams and truss members SHALL carry `IfcStyledItem` surface colours. The
colours only help tell elements apart and have no building meaning. The stair, ground, railing,
roof and structure colours SHALL each be at least 0.02 away in RGB distance from every other entry
in `STYLES`, so the viewer's `styleOf` recognises them as themselves rather than as a wall or a slab
and patching their upward faces.

#### Scenario: Viewer colours

- **WHEN** the IFC is opened in any viewer
- **THEN** walls, slabs, doors and glazing appear in distinct colours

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

## ADDED Requirements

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
