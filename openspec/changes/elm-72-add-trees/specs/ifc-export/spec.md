# Spec Delta

## MODIFIED Requirements

### Requirement: Spatial structure and units

The file SHALL nest `IfcProject` → `IfcSite` → `IfcBuilding` → `IfcBuildingStorey`. Each storey's
`Elevation` SHALL be the storey elevation. Walls, slabs, doors, windows, railings, furnishings,
dormers, beams, trusses, gutters, downpipes and trees SHALL be contained in their storey, and spaces SHALL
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

#### Scenario: Storey with a tree

- **WHEN** a storey has a tree
- **THEN** its `IfcGeographicElement` is contained in that storey, not in the site

### Requirement: Element names and tags

Every element's `Tag` SHALL be its model id, and its `Name` SHALL be the model name, falling back to
the id. A dormer's derived parts SHALL carry the dormer's id as `Tag`, and their `Name` SHALL be a
derived part name such as `dormer-attic front`, so every part names one model element. A truss's
derived members SHALL carry the truss's id as `Tag`, and their `Name` SHALL be a derived member name
such as `truss-attic start chord`. A gutter and a downpipe SHALL each be one `IfcPipeSegment`
carrying its id as `Tag`. A chimney SHALL be one `IfcChimney` carrying its id as `Tag`. A tree SHALL be one `IfcGeographicElement` carrying its id as `Tag`, and its `GlobalId` SHALL be derived from its id.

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

#### Scenario: Tree identity

- **WHEN** a tree has id `tree-oak` and no name
- **THEN** its `IfcGeographicElement` has `Tag` `tree-oak` and `Name` `tree-oak`

#### Scenario: Named tree

- **WHEN** a tree has id `tree-oak` and name `Oak`
- **THEN** its `Name` is `Oak` and its `Tag` is `tree-oak`

#### Scenario: Canopy identity

- **WHEN** a canopy has id `canopy-front` and no name
- **THEN** its `IfcCovering` has `Tag` `canopy-front` and `Name` `canopy-front`

#### Scenario: Surround identity

- **WHEN** a surround has id `surround-front` and no name
- **THEN** its `IfcCovering` has `Tag` `surround-front` and `Name` `surround-front`

### Requirement: Display colours

Walls, slabs, doors, glazing, frames and bars, window sills, stair flights and stair landings,
ground slabs, paving slabs, grass slabs, soil slabs, railings, roof planes, beams, truss members,
gutters, downpipes, chimneys and tree trunks and canopies SHALL carry `IfcStyledItem` surface colours. The colours only help
tell elements apart and have no building meaning. The sill, stair, ground, paving, grass, soil,
railing, roof, structure, drainage, chimney, bark, foliage, doorPvc and doorPvcPanel colours SHALL each be at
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

#### Scenario: Tree colours

- **WHEN** the IFC is opened in any viewer
- **THEN** a tree's trunk and canopy appear in two distinct colours, bark brown and foliage green,
  distinct from walls, slabs, grass slabs, soil slabs and stairs

#### Scenario: Foliage is not recognised as a stair or a slab

- **WHEN** the viewer looks for the nearest displayed colour to a canopy's material
- **THEN** it finds `foliage`, never `stair`, `grass` or `soil`, so the canopy is not recoloured

#### Scenario: Tree material is not recognised as a wall or slab

- **WHEN** the viewer's plan style looks for the wall and slab colours among a tree's materials
- **THEN** it finds neither, so the classifier leaves the tree's materials alone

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

### Requirement: Storey above-ground flag

Every `IfcBuildingStorey` SHALL carry `AboveGround` in a `Pset_BuildingStoreyCommon` property set. A
storey whose floor is at or above the ground level SHALL be `TRUE`. Otherwise, a storey whose
highest element reaches no higher than the ground level, not counting its trees, SHALL be `FALSE`, and any other storey SHALL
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

#### Scenario: Tree on a sunken storey

- **WHEN** the ground level is -450 mm and a storey's floor is at -1650 mm, nothing on it but a
  slab reaches higher than -1650 mm, and it has a 7000 mm tree
- **THEN** its `AboveGround` is `FALSE`, because a tree is not part of the storey's fabric

## ADDED Requirements

### Requirement: Tree export

A tree SHALL be written as one `IfcGeographicElement` with `PredefinedType` `USERDEFINED` and
`ObjectType` `Tree` (IFC4 has no `VEGETATION`), contained in the storey it stands on and placed at the foot of its trunk. It SHALL NOT be written
as any other class, such as `IfcFurniture` or `IfcBuildingElementProxy`.

#### Scenario: Trunk and canopy

- **WHEN** a tree has a `trunkDiameter` of 300, a `trunkHeight` of 2000, a `height` of 7000 and a
  `canopyDiameter` of 5000
- **THEN** its body is a cylinder of diameter 300 from the foot up to the canopy's centre at 4500,
  and an ellipsoid of horizontal diameter 5000 spanning 2000 to 7000, so the trunk is never
  visibly detached from the canopy

#### Scenario: Tree on the garden storey

- **WHEN** a storey has a tree
- **THEN** the IFC holds one `IfcGeographicElement` (`USERDEFINED`, `ObjectType` `Tree`) in that storey, with a trunk and a
  canopy, and IfcOpenShell validation passes

#### Scenario: Foot of the trunk

- **WHEN** a tree on a storey at elevation -1200 has `elevationOffset` 100
- **THEN** its foot is at -1100 and its top at -1100 plus `height`

#### Scenario: No trees

- **WHEN** a model has no trees
- **THEN** its IFC is byte-identical to the IFC written before this change

### Requirement: Trees and the derived ground

The derived ground's plan extent and shadow reach SHALL count trees as part of what stands on it:
its margin SHALL cover each canopy, and the shadow of the tallest tree at the sun's lowest
elevation, as it covers the building's.

#### Scenario: Tall tree

- **WHEN** a tree is the highest thing on the site
- **THEN** the ground extends past the tree's canopy by at least the tree's longest shadow

#### Scenario: Low canopy beyond the building

- **WHEN** a canopy reaches 3 m past the building's walls
- **THEN** the ground's plan extent includes the whole canopy
