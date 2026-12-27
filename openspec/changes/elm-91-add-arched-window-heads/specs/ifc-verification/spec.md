# Spec Delta

## ADDED Requirements

### Requirement: Arched window volumes

The round-trip SHALL expect an arched window's volume from its clipped geometry: the wall loses the
opening's elevation area × thickness, and the filling is its clipped pane area × 50 mm plus its
clipped frame and bar area × 70 mm, plus the external sill when written. The expected volume SHALL
allow for web-ifc's measured arc tessellation. This extends the _Expected volumes_ list, replacing the
rectangular opening subtraction and window volume for an arched opening.

#### Scenario: Arched opening cuts the wall

- **WHEN** a wall has a semicircular-arched window
- **THEN** the round-trip expects the wall to lose the arched elevation area × thickness, not width × thickness × height

#### Scenario: Arched filling volume

- **WHEN** an arched window's clipped panes, frame and bars are summed
- **THEN** their areas add up to the arched opening's area, and the expected filling volume is the pane area × 50 mm plus the frame and bar area × 70 mm

#### Scenario: Arc mesh deficit allowed

- **WHEN** web-ifc meshes an arched window's arc as a polygon
- **THEN** the expected volume allows for the measured tessellation deficit, so a correct arch passes the round-trip

#### Scenario: Wrong rise fails

- **WHEN** the writer builds an arched window's void with a rise different from the model's
- **THEN** the round-trip reports an ERROR against the wall saying its volume differs from the model

#### Scenario: Square window volume unchanged

- **WHEN** a window has no arch
- **THEN** the round-trip expects its rectangular opening subtraction and filling volume, as before
