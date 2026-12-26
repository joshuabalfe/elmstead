# Spec Delta

## MODIFIED Requirements

### Requirement: Roof diff status reaches its planes

In Diff mode, a roof's added or removed status SHALL colour each of its planes, and its changed
status SHALL colour only the planes it added or changed, because the
`IfcRoof` that carries the roof's id has no geometry. A plane of a changed roof that is identical in
both models SHALL be drawn as unchanged. A removed roof's planes, and a plane a changed
roof lost, SHALL be drawn as ghosts. A roof's outlines and ghosts SHALL be drawn only when its roof
would be (see _Which roofs are drawn_), and flying to a roof SHALL frame its planes, choosing the
Roof notch first when the selection does not draw it.

#### Scenario: Changed pitch

- **WHEN** a revision changes one plane's pitch and Diff mode is on
- **THEN** the changes panel lists the roof as changed, and that plane is drawn in the changed
  colour

#### Scenario: Unchanged plane of a changed roof

- **WHEN** a revision changes the rear plane of a two-plane roof and leaves its front plane alone
- **THEN** the rear plane is drawn in the changed colour and the front plane as unchanged

#### Scenario: Removed roof

- **WHEN** a revision removes a roof and Diff mode is on
- **THEN** the roof's planes are drawn as removed ghosts from the base model

#### Scenario: A lost plane

- **WHEN** a revision keeps a gable's rear plane and drops its front one
- **THEN** the roof is listed as changed and the dropped plane is drawn as a ghost

#### Scenario: Hidden roof in Diff

- **WHEN** a revision changes or removes the main roof and the selection is on the attic's notch
- **THEN** no outline or ghost of that roof is drawn, so the picture matches an unchanged revision

#### Scenario: Flying to a roof

- **WHEN** the selection is on the attic's notch and the user clicks the changed roof in the changes
  panel
- **THEN** the Roof notch is chosen and the camera frames the roof's planes

## ADDED Requirements

### Requirement: Diff mode draws only the changed part of an element

In Diff mode, a changed element with parts (see _A changed element's gained and lost parts_) SHALL be
drawn plain, with its gained part in the changed colour and its lost part as a removed ghost, clipped
from the element's own IFC meshes (the revision's, and the base's). An element without parts SHALL be
drawn whole. Parts SHALL follow their storey's visibility and stay solid under Transparency.

#### Scenario: Wall ends sooner

- **WHEN** a revision shortens a wall and Diff mode is on
- **THEN** the wall is plain and the stretch it lost is drawn as a red ghost where it was

#### Scenario: Wall extended

- **WHEN** a revision extends a wall 600 mm and Diff mode is on
- **THEN** only the new 600 mm of the wall is in the changed colour

#### Scenario: Roof plane with a notch

- **WHEN** a revision cuts a notch out of a roof plane and Diff mode is on
- **THEN** the plane is plain and the notch is drawn as a red ghost

#### Scenario: No parts

- **WHEN** a changed element has no parts, such as a wall whose covering changed
- **THEN** it is drawn whole in the changed colour

#### Scenario: Hidden storey

- **WHEN** a part's storey is hidden
- **THEN** the part is hidden with it
