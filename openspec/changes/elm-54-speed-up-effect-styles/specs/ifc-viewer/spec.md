# Spec Delta

## ADDED Requirements

### Requirement: Effect styles stay responsive

While the camera is moving, a style that draws through an effect (`blueprint`, `sketch`) SHALL draw its
effect at a reduced pixel ratio, no higher than 0.75 device pixels per CSS pixel, and SHALL return to the
display's pixel ratio once the camera has been still for 150 ms. Labels, dimensions and measure markers
SHALL be drawn at the display's pixel ratio throughout. `plan` and `ifc`, and snapshots, SHALL be
unaffected. A snapshot SHALL always be drawn at the full pixel ratio.

#### Scenario: Moving the camera

- **WHEN** the camera moves in `sketch` or `blueprint` style on a display at a pixel ratio of 2
- **THEN** the effect's render targets are at most 0.75 of a CSS pixel per pixel while it moves

#### Scenario: Camera at rest

- **WHEN** the camera has not moved for 150 ms
- **THEN** the effect's render targets are back at the display's pixel ratio and the next frame is drawn at it

#### Scenario: Overlays stay crisp

- **WHEN** the camera is moving and a room label is shown
- **THEN** the label is drawn at the display's pixel ratio, not at the effect's reduced one

#### Scenario: Other styles

- **WHEN** the style is `plan` or `ifc`
- **THEN** the camera's motion changes nothing about how the frame is drawn
