## ADDED Requirements

### Requirement: Rolling door curtain depth

A rolling door's curtain line and guide blocks SHALL be drawn where its leaf stands across the wall:
at the middle of the wall's thickness, or at the depth its `leafAt` gives. The wall-top gap overlay
SHALL draw them at the same depth.

#### Scenario: Curtain against a face

- **WHEN** a rolling door sets `leafAt: { face: "right" }`
- **THEN** its curtain line is drawn 35 mm inside the wall's right face, and the same distance the
  other side of the middle with `{ face: "left" }`
