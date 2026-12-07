## ADDED Requirements

### Requirement: Default window frame pieces

A window whose design does not specify a frame SHALL be written with the 50 mm default frame: the
same four 70 mm deep frame boxes in the frame colour as a design's own frame, and glass panels
reduced to what is inside it. The frame, bars and panels SHALL NOT overlap and their areas SHALL add
up to the opening's. Roof windows and dormer windows SHALL follow the same rule in their own
frames.

#### Scenario: Window with no component

- **WHEN** a 900 × 1200 window has no component
- **THEN** its `IfcWindow` has one glass panel 800 × 1100 and four frame boxes, and their areas add up to 900 × 1200

#### Scenario: Round-trip

- **WHEN** a model with frameless windows is built
- **THEN** the round-trip volume check passes, expecting the default frame
