# Spec Delta

## MODIFIED Requirements

### Requirement: One-of-every-kind fixture

The tests SHALL have a fixture model with at least one element in every storey collection and every
component collection, and a context building with a mass, a roof and a dormer, whose id walk yields every node kind. A test SHALL fail when a node kind is
added that the fixture does not yield. Tests that claim to cover every kind SHALL use this fixture,
not a building model.

#### Scenario: A new kind without a fixture element

- **WHEN** a node kind is added to the id walk and the fixture has no element of it
- **THEN** the fixture's coverage test fails naming the missing kind

#### Scenario: The fixture passes the checks

- **WHEN** the model checks run on the fixture
- **THEN** they report no issue
