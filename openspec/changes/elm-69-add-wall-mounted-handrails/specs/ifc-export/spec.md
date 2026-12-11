# Spec Delta

## MODIFIED Requirements

### Requirement: Railings

A railing SHALL be an `IfcRailing` in its storey. Its `PredefinedType` SHALL be `HANDRAIL` when
wall-mounted or its effective bases differ (an omitted base is 0), and `GUARDRAIL` when
free-standing with equal bases. Its body SHALL be the swept top rail, whose top surface is
`height` above the walking surface, plus posts when free-standing and no posts when wall-mounted,
all in the railing colour.

#### Scenario: Sloped handrail

- **WHEN** a railing's end base is above its start base
- **THEN** its `IfcRailing` has `PredefinedType` `HANDRAIL` and its rail rises from start to end

#### Scenario: Level guardrail

- **WHEN** a free-standing railing omits both bases
- **THEN** its `IfcRailing` has `PredefinedType` `GUARDRAIL` and its rail is level

#### Scenario: Rail and posts

- **WHEN** a free-standing railing is 2000 mm long with a 900 mm height
- **THEN** its body contains one top rail and posts at both ends and at intervals no greater than 160 mm, in the railing display colour

#### Scenario: Wall-mounted handrail

- **WHEN** a railing has `mounting: "wall"`
- **THEN** its `IfcRailing` has `PredefinedType` `HANDRAIL` and its body contains the top rail only, with no posts, even when its bases are equal

#### Scenario: Oriented rail

- **WHEN** a railing's bases differ
- **THEN** its rail solid's axis runs along the 3D rail line and its extrusion depth is the 3D length
