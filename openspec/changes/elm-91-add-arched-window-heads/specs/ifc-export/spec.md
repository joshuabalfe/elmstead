# Spec Delta

## ADDED Requirements

### Requirement: Arched window heads

An arched window's opening void SHALL be its elevation profile — a rectangle from the sill to the
springing line and a circular arc from the springing line to the apex — extruded through the wall's
thickness. Its filling SHALL carry the same head: the frame's head follows the arc and the glazing
grid continues into it, the head's panes and bars clipped to the arc. `IfcWindow.OverallHeight` SHALL
be the height to the apex. The opening's plan footprint SHALL stay the full-width rectangle.

#### Scenario: Semicircular void and filling

- **WHEN** a window has a semicircular arch
- **THEN** its void and its filling have a semicircular head of radius half the width, and the round-trip volume check passes for both

#### Scenario: Segmental void and filling

- **WHEN** a window has a segmental arch
- **THEN** its void and its filling have a segmental head rising `rise` above the springing line, and the round-trip volume check passes for both

#### Scenario: The grid continues into the head

- **WHEN** an arched window has a design with several columns and rows
- **THEN** the vertical and horizontal glazing bars run up into the head and the head's panes are clipped to the arc, so the whole grid fans into the curve

#### Scenario: Height to the apex

- **WHEN** an arched window of total height `h` is exported
- **THEN** `IfcWindow.OverallHeight` is `h`, the height to the apex

#### Scenario: A square-headed window is unchanged

- **WHEN** a window has no `arch`
- **THEN** its void and filling are written exactly as before, byte-identical
