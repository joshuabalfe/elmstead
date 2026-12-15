# Spec Delta

## MODIFIED Requirements

### Requirement: Element names and tags

Every element's `Tag` SHALL be its model id, and its `Name` SHALL be the model name, falling back to
the id. A dormer's derived parts SHALL carry the dormer's id as `Tag`, and their `Name` SHALL be a
derived part name such as `dormer-attic front`, so every part names one model element. A truss's
derived members SHALL carry the truss's id as `Tag`, and their `Name` SHALL be a derived member name
such as `truss-attic start chord`. A gutter and a downpipe SHALL each be one `IfcPipeSegment`
carrying its id as `Tag`. A chimney SHALL be one `IfcChimney` carrying its id as `Tag`.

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

### Requirement: Display colours

Walls, slabs, doors, glazing, frames and bars, window sills, stair flights and stair landings,
ground slabs, paving slabs, grass slabs, soil slabs, railings, roof planes, beams, truss members,
gutters, downpipes and chimneys SHALL carry `IfcStyledItem` surface colours. The colours only help
tell elements apart and have no building meaning. The sill, stair, ground, paving, grass, soil,
railing, roof, structure, drainage, chimney, doorPvc and doorPvcPanel colours SHALL each be at
least 0.02 away in RGB distance from every other entry in `STYLES`, so the viewer's `styleOf`
recognises them as themselves rather than as a wall or a slab and applies the right presentation
for their entry.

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

#### Scenario: PVC door colour

- **WHEN** the IFC is opened in any viewer
- **THEN** PVC doors appear in a colour distinct from wooden doors, frames and sills

#### Scenario: PVC door material is recognised as itself

- **WHEN** the viewer looks for a displayed colour among a PVC door's material
- **THEN** it finds `doorPvc` or `doorPvcPanel`, so the blueprint draws the door as itself rather than as an unknown material

## ADDED Requirements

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
