# Spec Delta

## ADDED Requirements

### Requirement: Roof plane volumes

The round-trip SHALL expect each roof plane's mesh volume to be its outline's plan area ×
`thickness / cos(pitch)`, using the shared roof geometry functions. It SHALL compare each plane on
its own and expect no volume for the `IfcRoof` container.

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
