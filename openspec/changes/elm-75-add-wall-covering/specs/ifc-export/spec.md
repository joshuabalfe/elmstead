# Spec Delta

## ADDED Requirements

### Requirement: A covered wall is written with an IfcCovering

For each wall with a `covering`, the IFC SHALL contain one `IfcCovering` of predefined type
`CLADDING`, related to the wall by `IfcRelCoversBldgElements`, in the wall's storey. Its body SHALL
lie outside the named face of the wall, as thick as the covering says, and as long and high as
the wall's face. It SHALL carry an `IfcSurfaceStyle` in the covering's colour.

#### Scenario: The covering is written once per covered wall

- **WHEN** two walls are covered and one is not
- **THEN** the IFC has two coverings, each related to its own wall

### Requirement: A covering is open wherever its wall is

A covering SHALL be open wherever the wall has an opening or a recess through its face, following
the opening's footprint on that face, so a window or door, splayed or not, is not covered.

#### Scenario: A recess is not covered over

- **WHEN** a recess is cut into the covered face
- **THEN** the covering is open over the recess

### Requirement: A covering is identified apart from its wall

A covering SHALL carry a Tag of its own, and a GlobalId derived from its wall's id, so a rebuild
gives the same ones and its geometry is never counted as its wall's.

#### Scenario: A covered wall has a cladding

- **WHEN** a model with one covered wall is built
- **THEN** the IFC has one `IfcCovering` with predefined type `CLADDING`, related to that wall and carrying the colour given

#### Scenario: A covering has its own identity

- **WHEN** a covered model is built twice
- **THEN** each covering has a Tag of its own and the same GlobalId both times

#### Scenario: A splayed window is cut at its splay

- **WHEN** a covered wall has a window splayed toward the covered face
- **THEN** the covering's opening on that face is the splayed width

#### Scenario: Openings stay open

- **WHEN** a covered wall has a window
- **THEN** the covering has no material across the window's opening on the covered face

#### Scenario: An uncovered model has no coverings

- **WHEN** no wall has a `covering`
- **THEN** the IFC contains no `IfcCovering`

#### Scenario: The covering round-trips

- **WHEN** a model with coverings is built
- **THEN** the round-trip check and the IfcOpenShell checks pass, the wall's volume is unchanged by its covering, and the covering's volume matches its expected volume

#### Scenario: A covering that covers a window fails the check

- **WHEN** a covering's volume is larger than its face's area less the openings, times its thickness
- **THEN** the round-trip check reports it
