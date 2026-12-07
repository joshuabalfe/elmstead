# Spec Delta

## ADDED Requirements

### Requirement: Recesses become blind voids

A recess SHALL be written as an `IfcOpeningElement` with `PredefinedType` `RECESS`, voiding its host
wall through `IfcRelVoidsElement`, and SHALL have no `IfcRelFillsElement`. Its body SHALL be a box in
the wall's coordinates, from `offsetAlongWall` for `width`, from the host face inward by `depth`
and from `sillHeight` for `height`, extended slightly beyond the face so the cut is clean. It SHALL carry the recess's id as its `Tag`, and its GlobalId SHALL come from that id, so it is stable.

#### Scenario: Recess in a wall

- **WHEN** a model has one recess on a wall
- **THEN** the IFC has one `IfcOpeningElement` `RECESS` related to that wall by `IfcRelVoidsElement`, and nothing fills it

#### Scenario: Wall is one wall

- **WHEN** a wall has two recesses
- **THEN** the IFC has one `IfcWall` for it, and its mesh has the two pockets in it

#### Scenario: Blind

- **WHEN** a wall 450 mm thick has a recess 200 mm deep
- **THEN** the wall's mesh still has material across the full 450 mm behind the recess's back face

#### Scenario: Stable GlobalId

- **WHEN** the model is built twice, or the recess's width changes
- **THEN** the recess's GlobalId is the same each time

#### Scenario: No recesses

- **WHEN** a model has no recesses
- **THEN** its IFC is byte-identical to what it was before recesses existed
