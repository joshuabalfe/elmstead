## ADDED Requirements

### Requirement: Windows with no design leave room for the default frame

A window, roof window or dormer window with no design, or whose design has no frame, SHALL be
checked as if it had the 50 mm default frame: twice that frame, plus any glazing bars, SHALL be less
than its width and its height.

#### Scenario: Window too narrow for the default frame

- **WHEN** a window 90 mm wide has no component
- **THEN** an ERROR against the window says the frame leaves no glass across

#### Scenario: Window with no component and room for glass

- **WHEN** a 900 × 1200 window has no component
- **THEN** no ERROR is reported
