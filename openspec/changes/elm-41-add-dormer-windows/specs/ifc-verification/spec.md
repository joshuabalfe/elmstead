# Spec Delta

## MODIFIED Requirements

### Requirement: Roof plane volumes

The round-trip SHALL expect each roof plane's mesh volume to be its outline's plan area ×
`thickness / cos(pitch)`, using the shared roof geometry functions, minus `width × height ×
thickness` for each roof window in it and `width × depth × thickness` for each dormer in it. It
SHALL compare each plane on its own and expect no volume for the `IfcRoof` container. Each roof
window SHALL be expected to have the volume of a wall window of the same size and design: pane area
× 50 mm plus frame and bar area × 70 mm.

#### Scenario: Pitched plane volume

- **WHEN** a 4512 mm × 6000 mm plane at atan(3200 / 4512) with a 200 mm thickness is round-tripped
- **THEN** the round-trip expects 27.072 m² × 0.2 m / cos(pitch), about 6.64 m³

#### Scenario: Plane extruded square to the slope

- **WHEN** a plane's IFC body is extruded along its normal by `thickness`, instead of vertically by
  `thickness / cos(pitch)`
- **THEN** its volume matches but the IFC test on the solid's extrusion direction fails, because a
  volume-only round-trip cannot tell the two apart

#### Scenario: Flat roof volume

- **WHEN** a plane with pitch 0 is round-tripped
- **THEN** the round-trip expects its outline area × thickness, as for a slab

#### Scenario: Plane with a roof window

- **WHEN** that 6.64 m³ plane has a 780 × 980 roof window
- **THEN** the round-trip expects the plane to lose 0.78 × 0.98 × 0.2 ≈ 0.153 m³

#### Scenario: Plane with a dormer

- **WHEN** that 6.64 m³ plane has a dormer 1200 wide and 1600 deep on the slope, cut through the 200
  mm plane
- **THEN** the round-trip expects the plane to lose 1.2 × 1.6 × 0.2 = 0.384 m³

#### Scenario: Roof window not cut

- **WHEN** a roof plane's IFC mesh still includes the volume of its roof window's opening
- **THEN** build reports an ERROR against that plane saying its volume differs from the model

## ADDED Requirements

### Requirement: Dormer volumes

The round-trip SHALL expect a dormer's mesh volume, summed over every part that carries its `Tag`,
to be the volume the shared dormer geometry gives: the front wall after its window's cut, the two
cheeks, the dormer roof, and the window's panes and frame and bars. It SHALL compare the dormer as
one element; there is no back wall.

#### Scenario: Dormer volume

- **WHEN** a dormer's summed IFC mesh volume differs from the shared geometry's volume for its
  value
- **THEN** build reports an ERROR against the dormer saying its volume differs from the model

#### Scenario: Dormer roof too thick

- **WHEN** the writer extrudes the dormer roof 20 mm too thick
- **THEN** the dormer's summed volume is larger and the round-trip reports it

#### Scenario: Missing part

- **WHEN** a dormer's cheek is written with no body
- **THEN** the dormer's summed volume is short and the round-trip reports it

### Requirement: Shared Tags accumulate

The geometry map SHALL sum the volume and triangles of every mesh with the same `Tag`, and report
`COMPOUND` when a `Tag` has more than one part. A `Tag` with one mesh SHALL keep its own IFC type.

#### Scenario: Dormer parts

- **WHEN** a dormer's parts share its `Tag`
- **THEN** the map's volume and triangles for that `Tag` are their sums, and its `ifcType` is
  `COMPOUND`

#### Scenario: One mesh

- **WHEN** a roof plane has its own `Tag` and one mesh
- **THEN** the map reports `IfcSlab` for it, as before
