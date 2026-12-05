# Spec Delta

## MODIFIED Requirements

### Requirement: A dormer's roof meets the host roof

A dormer's lowest back edge SHALL meet the host plane's top surface there within 1 mm: the back eave
for a shed roof, and the eave for a gabled one. Above it the dormer does not run into the roof;
below it the roof cuts into the host roof. Either SHALL be an ERROR against the dormer, and the
dormer has no back wall. A gabled roof runs on behind the opening until its ridge meets the host
plane's top surface, and that meeting SHALL lie inside the plane's top surface; a ridge that would
meet it beyond the plane, such as above the host's ridge, SHALL be an ERROR against the dormer.

#### Scenario: Shed roof too low

- **WHEN** a shed dormer's back eave is 100 mm below the host plane's top surface at the back edge
- **THEN** an ERROR against the dormer says its roof does not meet the host roof: its lowest back
  edge is 100 mm below it

#### Scenario: Shed roof too high

- **WHEN** a shed dormer's back eave is 100 mm above the host plane's top surface at the back edge
- **THEN** an ERROR against the dormer says its roof does not meet the host roof

#### Scenario: Gabled eave at the surface

- **WHEN** a gabled dormer's eave meets the host plane's top surface at the back edge
- **THEN** no ERROR is reported; its roof runs on until its ridge meets the host roof

#### Scenario: Gabled ridge beyond the plane

- **WHEN** a gabled dormer's ridge would meet the host plane's top surface beyond the plane's
  outline
- **THEN** an ERROR against the dormer says its ridge meets the host roof that far beyond its
  plane's top surface
