# Spec Delta

## ADDED Requirements

### Requirement: Effect styles stay responsive

A style that draws through an effect (`blueprint`, `sketch`) SHALL be able to draw its effect, while the
camera is moving, at a pixel ratio no higher than the one the URL gives (`?moving=<ratio>`), and SHALL
return to the display's pixel ratio once the camera has been still for 150 ms. With no `moving` the limit
is 2, the most the display's ratio can be, so nothing is reduced. Labels, dimensions and measure markers
SHALL be drawn at the display's pixel ratio throughout. `plan` and `ifc`, and snapshots, SHALL be
unaffected. A snapshot SHALL always be drawn at the full pixel ratio.

#### Scenario: Moving the camera

- **WHEN** the viewer is opened with `?moving=1` and the camera moves in `sketch` or `blueprint` style on a display at a pixel ratio of 1.5
- **THEN** the effect's render targets are at most 1 device pixel per CSS pixel while it moves

#### Scenario: No `moving`

- **WHEN** the camera moves in `sketch` or `blueprint` style with no `moving` parameter
- **THEN** the effect's render targets stay at the display's pixel ratio

#### Scenario: Camera at rest

- **WHEN** the camera has not moved for 150 ms
- **THEN** the effect's render targets are back at the display's pixel ratio and the next frame is drawn at it

#### Scenario: Overlays stay crisp

- **WHEN** the camera is moving and a room label is shown
- **THEN** the label is drawn at the display's pixel ratio, not at the effect's reduced one

#### Scenario: Other styles

- **WHEN** the style is `plan` or `ifc`
- **THEN** the camera's motion changes nothing about how the frame is drawn

### Requirement: The viewer draws only when the picture can have changed

In every style the viewer SHALL NOT redraw the canvas on a tick where nothing that could change the
picture has happened, and the canvas SHALL show the scene as it is once the viewer is quiet.

#### Scenario: At rest

- **WHEN** the viewer has shown a picture and nothing has changed for a second
- **THEN** no frame is drawn

#### Scenario: A change

- **WHEN** the camera moves, a switch is toggled, a storey, revision or style is chosen, or the window is resized
- **THEN** once the viewer is quiet, a frame drawn afresh from the scene equals what the canvas shows, in every style

#### Scenario: The sharp frame after motion

- **WHEN** the camera stops after moving in `sketch` or `blueprint` style
- **THEN** a frame is drawn at the display's pixel ratio without any other change or input
