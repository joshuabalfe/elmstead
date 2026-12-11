# Spec Delta

## ADDED Requirements

### Requirement: Tree volume

The round-trip check SHALL read each tree back from the IFC under its `Tag` and compare the total
volume of its trunk and canopy with the volume the shared tree geometry derives from the stored
lengths, allowing for how the trunk's circle and the canopy's facets are meshed. A tree that is
missing, or whose total volume is outside that allowance, SHALL fail the build.

#### Scenario: Tree round trip

- **WHEN** a model with a tree is built
- **THEN** the round-trip check finds the tree and its total volume matches

#### Scenario: Wrong canopy

- **WHEN** a tree is written with a canopy diameter other than the one in the model
- **THEN** the round-trip check fails and names the tree's id

#### Scenario: Wrong trunk

- **WHEN** a tree is written with a trunk diameter other than the one in the model
- **THEN** the round-trip check fails and names the tree's id

#### Scenario: Missing tree

- **WHEN** the IFC has no `IfcGeographicElement` for a tree in the model
- **THEN** the round-trip check fails and names the tree's id
