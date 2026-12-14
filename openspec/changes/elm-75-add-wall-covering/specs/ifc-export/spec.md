# Spec Delta

## ADDED Requirements

### Requirement: A covered wall is written with an IfcCovering

For each wall with a `covering`, the IFC SHALL contain one `IfcCovering` of predefined type
`CLADDING`, related to the wall by `IfcRelCoversBldgElements`, in the wall's storey. Its body SHALL
lie against the named face of the wall, as thick as the covering says, and as long and high as the
wall's face. It SHALL be open wherever the wall has an opening or a recess through that face, so a
window or door is not covered. It SHALL carry an `IfcSurfaceStyle` in the covering's colour. Its
GlobalId SHALL be derived from the wall's id so a rebuild gives the same one.

#### Scenario: A covered wall has a cladding

- **WHEN** a model with one covered wall is built
- **THEN** the IFC has one `IfcCovering` with predefined type `CLADDING`, related to that wall and carrying the colour given

#### Scenario: Openings stay open

- **WHEN** a covered wall has a window
- **THEN** the covering has no material across the window's opening on the covered face

#### Scenario: An uncovered model has no coverings

- **WHEN** no wall has a `covering`
- **THEN** the IFC contains no `IfcCovering`

#### Scenario: The covering round-trips

- **WHEN** a model with coverings is built
- **THEN** the round-trip check and the IfcOpenShell checks pass
