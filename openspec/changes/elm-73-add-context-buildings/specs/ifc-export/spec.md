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

#### Scenario: Model with a context building

- **WHEN** a model has one context building
- **THEN** the `IfcSite` aggregates two `IfcBuilding`s, the building first, and the context
  building's has no `IfcBuildingStorey`

## ADDED Requirements

### Requirement: Context buildings in the IFC

Each context building SHALL be one more `IfcBuilding` aggregated under the same `IfcSite`, after
the building, with no storeys. It SHALL take its id as `GlobalId` seed, its `name` as `Name`, and
`ObjectType` `context`. Each mass, roof plane and dormer SHALL be an `IfcBuildingElementProxy` with
`ObjectType` `context mass`, `context roof` or `context dormer`, its id as `Tag`, a solid body and
the context display colour. A context roof SHALL be written as no entity of its own.

#### Scenario: Neighbour with a dormer

- **WHEN** a context building has a mass, a roof with two planes and a dormer
- **THEN** its `IfcBuilding` contains four `IfcBuildingElementProxy`s tagged with the mass's, the
  planes' and the dormer's ids, each with a body

#### Scenario: Building unchanged

- **WHEN** a context building is added to a model
- **THEN** the building, its storeys and their elements are written with the same attributes and
  GlobalIds as without it, and only the site's aggregation gains the context `IfcBuilding`

### Requirement: Context display colour

Every context proxy SHALL carry one grey surface style, distinct from every building colour and
from the ground's, so another IFC tool shows context as grey massing.

#### Scenario: Context colour

- **WHEN** a context building is written
- **THEN** each of its proxies has the context grey as its surface style
