# Spec Delta

## MODIFIED Requirements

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
