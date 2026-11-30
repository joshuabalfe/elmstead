# Spec Delta

## ADDED Requirements

### Requirement: Roof helpers

`roofPlane(id, outline, { eaves, eavesHeight, pitch, thickness })` SHALL build a plain roof-plane
value, and `roof(id, planes, { name? })` a plain roof value. Neither SHALL compute heights, ridges
or volumes. The model supplies the plan geometry, the eaves, the pitch and the thickness only. A
model that derives a pitch from its own constants SHALL pass it in degrees, as for every other `Deg`.

#### Scenario: Plane values

- **WHEN** `roofPlane("roof-attic-front", outline, { eaves: { start, end }, eavesHeight: mm(0), pitch: deg(35), thickness: mm(200) })` is called
- **THEN** it returns a plane with exactly those values and no derived heights

#### Scenario: Assembling a gable roof

- **WHEN** `roof("roof-attic", [front, rear])` is called
- **THEN** it returns a roof whose planes are `front` and `rear`, in that order
