# Spec Delta

## ADDED Requirements

### Requirement: Tree helper

`tree` SHALL make a tree from an id, a plan point and the lengths of its trunk and canopy. It SHALL
take an optional name and an optional `elevationOffset` last. A tree helper call that omits a length
SHALL be a type error, so a model cannot leave a tree's size to a default.

#### Scenario: Tree with every length

- **WHEN** `tree("tree-oak", pt(m(4), m(2)), { trunkDiameter: mm(300), trunkHeight: m(2), height: m(7), canopyDiameter: m(5) })` is called
- **THEN** the tree has those lengths, no name and no `elevationOffset`

#### Scenario: Named tree on a raised bed

- **WHEN** `tree` is called with a name and an `elevationOffset` of `mm(300)`
- **THEN** the tree carries both

#### Scenario: Missing length

- **WHEN** `tree` is called without `canopyDiameter`
- **THEN** `npm run typecheck` fails
