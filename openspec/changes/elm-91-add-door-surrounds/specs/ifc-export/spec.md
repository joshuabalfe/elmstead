# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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

#### Scenario: Surround identity

- **WHEN** a surround has id `surround-front` and no name
- **THEN** its `IfcCovering` has `Tag` `surround-front` and `Name` `surround-front`

## ADDED Requirements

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
