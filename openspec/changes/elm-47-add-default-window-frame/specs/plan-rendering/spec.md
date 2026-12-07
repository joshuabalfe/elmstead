## ADDED Requirements

### Requirement: Default window frame on the plan

A window symbol SHALL show a block for each default frame piece the cut passes through, as it does
for a design's own frame, so a window with no specified frame no longer draws as an outline and
glazing lines alone.

#### Scenario: Window with no component

- **WHEN** the cut height passes through a window with no component
- **THEN** its symbol has blocks for the frame's jambs
