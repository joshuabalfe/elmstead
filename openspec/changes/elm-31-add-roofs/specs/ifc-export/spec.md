# Spec Delta

## MODIFIED Requirements

### Requirement: Display colours

Walls, slabs, doors, glazing, frames and bars, stair flights and stair landings, ground slabs,
railings and roof planes SHALL carry `IfcStyledItem` surface colours. The colours only help tell
elements apart and have no building meaning. The stair, ground, railing and roof colours SHALL each
be at least 0.02 away in RGB distance from every other entry in `STYLES`, so the viewer's `styleOf`
recognises them as themselves rather than as a wall or a slab and patching their upward faces.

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

## ADDED Requirements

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
