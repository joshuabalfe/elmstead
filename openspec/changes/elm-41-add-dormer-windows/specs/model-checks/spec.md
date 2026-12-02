# Spec Delta

## MODIFIED Requirements

### Requirement: Openings reference a component of their own kind

An opening's `componentId`, when present, SHALL name a component of the same kind: doors name door
components, and windows, roof windows and dormer windows name window components. Openings without
a `componentId` SHALL be allowed.

#### Scenario: Unknown component

- **WHEN** a window's `componentId` is not in `components`
- **THEN** an ERROR "componentId … is not in components" is reported against the window

#### Scenario: Wrong kind

- **WHEN** a door's `componentId` names a window component
- **THEN** an ERROR "componentId … is a window component" is reported against the door

#### Scenario: Roof window naming a door design

- **WHEN** a roof window's `componentId` names a door component
- **THEN** an ERROR "componentId … is a door component" is reported against the roof window

#### Scenario: Dormer window naming a door design

- **WHEN** a dormer window's `componentId` names a door component
- **THEN** an ERROR "componentId … is a door component" is reported against the dormer's window

### Requirement: Windows leave room for glass

For each window, roof window or dormer window with a design, twice the frame width plus the
glazing bars SHALL be less than the window's width across and its height up. The bars count as
(panes − 1) × bar width in each direction. A roof window's height is measured up the slope; a
dormer window's height is vertical, in its front wall.

#### Scenario: Frame and bars too wide

- **WHEN** a 300 mm wide window uses a design with a 100 mm frame and three columns of panes with 60 mm bars
- **THEN** an ERROR against the window says the frame and bars leave no glass across

#### Scenario: Roof window too short for its frame

- **WHEN** a roof window 150 mm high up the slope uses a design with a 100 mm frame
- **THEN** an ERROR against the roof window says the frame and bars leave no glass up

#### Scenario: Dormer window too narrow for its frame

- **WHEN** a dormer window 150 mm wide uses a design with a 100 mm frame
- **THEN** an ERROR against the dormer's window says the frame and bars leave no glass across

## ADDED Requirements

### Requirement: Dormers belong to a roof plane on their storey

Each dormer's `roofPlaneId` SHALL name a plane of a roof on the same storey. Naming anything else,
including a wall or a roof's own id, SHALL be an ERROR against the dormer.

#### Scenario: Missing plane

- **WHEN** a dormer names a plane that is on another storey
- **THEN** an ERROR "roofPlaneId … is not a roof plane on this storey" is reported against it

#### Scenario: Naming the roof

- **WHEN** a dormer's `roofPlaneId` is the id of a roof rather than one of its planes
- **THEN** the same ERROR is reported

### Requirement: Dormers fit their plane

A dormer's `width` × `depth` rectangle SHALL lie within its plane's outline at both faces of the
plane: the underside outline, and that outline moved `thickness × tan(pitch)` up the slope for the
top surface. An ERROR SHALL say which face it leaves and by how much, to the nearest millimetre.

#### Scenario: Past the ridge

- **WHEN** a dormer's `offsetUpSlope` plus `depth` is beyond the plane's slope length at the ridge
- **THEN** an ERROR against the dormer says it leaves the plane

#### Scenario: Leaving only at the top surface

- **WHEN** a dormer's front edge is 20 mm up the slope from its plane's downhill edge, on a 200 mm
  plane at 45°, where the top surface starts 200 mm up the slope from the underside's edge
- **THEN** an ERROR against the dormer says it leaves the plane's top surface by 180 mm

#### Scenario: Well inside

- **WHEN** a dormer lies 300 mm or more from every edge of its plane
- **THEN** no fit ERROR is reported

#### Scenario: Concave plane outline

- **WHEN** a dormer's rectangle crosses the notch in a concave plane outline
- **THEN** an ERROR against the dormer says it leaves the plane

### Requirement: A dormer's back wall stands on the host roof

A dormer's lowest back edge SHALL be at or above the host plane's top surface there: the back eave
for a shed roof, and the eave for a gabled one. Below it the derived back wall would have negative
height. A dormer roof below the host roof at the back SHALL be an ERROR against the dormer.

#### Scenario: Shed roof too low

- **WHEN** a shed dormer's back eave is 100 mm below the host plane's top surface at the back edge
- **THEN** an ERROR against the dormer says its back wall would be 100 mm below the host roof

#### Scenario: Gabled eave below

- **WHEN** a gabled dormer's eave is below the host plane's top surface at the back edge
- **THEN** an ERROR against the dormer is reported

#### Scenario: Gabled eave at the surface

- **WHEN** a gabled dormer's eave meets the host plane's top surface at the back edge
- **THEN** no back-wall ERROR is reported, and the back wall is the gable triangle above the host
  roof

#### Scenario: Ridge above

- **WHEN** a gabled dormer's ridge is above the host plane's top surface at the back edge
- **THEN** no back-wall ERROR is reported

### Requirement: A dormer has room behind its front wall

A dormer's `depth` SHALL leave room between its front and back walls: `depth·cos(hostPitch)` SHALL
be greater than `2 × wallThickness`. A dormer too shallow for its two walls and a cheek SHALL be an
ERROR against the dormer.

#### Scenario: Too shallow

- **WHEN** a dormer with `depth` 100 has 200 mm front and back walls on a 45° plane, so its plan
  depth is about 71 mm
- **THEN** an ERROR against the dormer says its depth leaves no room between its walls

#### Scenario: Deep enough

- **WHEN** a dormer with `depth` 1600 has 100 mm front and back walls on a 45° plane
- **THEN** no depth ERROR is reported

### Requirement: A dormer window fits its front wall

A dormer's window SHALL fit the part of the front wall above the host plane's top surface: its
`width` SHALL be no more than `width − 2 × wallThickness`, and `sillHeight + height` no more than
`frontHeight`. A window that does not fit SHALL be an ERROR against the dormer, naming across or up.

#### Scenario: Too wide

- **WHEN** a 1400 mm window is centred in a 1500 mm dormer with 100 mm walls
- **THEN** an ERROR against the dormer says the window is wider than its front wall

#### Scenario: Too tall

- **WHEN** a window with `sillHeight` 300 and `height` 1200 sits in a front wall of
  `frontHeight` 1400
- **THEN** an ERROR against the dormer says the window is taller than its front wall

#### Scenario: Fits

- **WHEN** a 900 mm window with `sillHeight` 300 and `height` 1100 sits in a 1500 mm dormer with
  100 mm walls and `frontHeight` 1400
- **THEN** no window-fit ERROR is reported

### Requirement: Dormers and roof windows on one plane do not overlap

A dormer's rectangle in its plane's frame SHALL NOT share area with another dormer's or a roof
window's rectangle on the same plane. An overlap SHALL be an ERROR against both elements.

#### Scenario: Dormer and roof window

- **WHEN** a dormer and a roof window on one plane share part of their rectangles
- **THEN** an ERROR is reported against both

#### Scenario: Two dormers side by side

- **WHEN** two dormers on one plane meet along one edge and share no area
- **THEN** no overlap is reported

#### Scenario: Two dormers overlapping

- **WHEN** two dormers on one plane share part of their rectangles
- **THEN** an ERROR is reported against both
