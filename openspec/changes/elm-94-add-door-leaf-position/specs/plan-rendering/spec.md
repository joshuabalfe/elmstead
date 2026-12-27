## ADDED Requirements

### Requirement: Door symbols follow the leaf position

A door's plan symbol SHALL stand where its leaf stands across the wall when the door sets `leafAt`.
The wall-top gap overlay SHALL draw it the same way.

- A rolling door's curtain line and guide blocks SHALL be drawn at the leaf.
- A hinged door SHALL hinge on its leaf body's face on the side it opens towards.
- A sliding door's tracks SHALL spread across its leaf's body, where the IFC places its leaves.

A door without `leafAt` SHALL draw as before.

#### Scenario: Curtain against a face

- **WHEN** a rolling door with a framed design sets `leafAt: { face: "right" }`
- **THEN** its curtain line is drawn 35 mm inside the wall's right face, and the same distance the
  other side of the middle with `{ face: "left" }`

#### Scenario: Hinged door flush with the face it opens towards

- **WHEN** a hinged door that opens to the left sets `leafAt: { face: "left" }`
- **THEN** its plan symbol is the same as without `leafAt`
