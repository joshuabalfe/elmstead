## MODIFIED Requirements

### Requirement: Openings reference a component of their own kind

An opening's `componentId`, when present, SHALL name a component of the same kind: doors name door
components, and windows and roof windows name window components. Openings without a `componentId`
SHALL be allowed.

#### Scenario: Unknown component

- **WHEN** a window's `componentId` is not in `components`
- **THEN** an ERROR "componentId … is not in components" is reported against the window

#### Scenario: Wrong kind

- **WHEN** a door's `componentId` names a window component
- **THEN** an ERROR "componentId … is a window component" is reported against the door

#### Scenario: Roof window naming a door design

- **WHEN** a roof window's `componentId` names a door component
- **THEN** an ERROR "componentId … is a door component" is reported against the roof window

### Requirement: Windows leave room for glass

For each window or roof window with a design, twice the frame width plus the glazing bars SHALL be
less than the window's width across and its height up. The bars count as (panes − 1) × bar width in
each direction. A roof window's height is measured up the slope.

#### Scenario: Frame and bars too wide

- **WHEN** a 300 mm wide window uses a design with a 100 mm frame and three columns of panes with 60 mm bars
- **THEN** an ERROR against the window says the frame and bars leave no glass across

#### Scenario: Roof window too short for its frame

- **WHEN** a roof window 150 mm high up the slope uses a design with a 100 mm frame
- **THEN** an ERROR against the roof window says the frame and bars leave no glass up

### Requirement: Openings belong to a wall on their storey

Each door's and window's `wallId` SHALL name a wall on the same storey. A zero-length wall SHALL be
an ERROR. Roof windows SHALL be checked against their roof plane instead (see _Roof windows belong
to a roof plane on their storey_).

#### Scenario: Missing host wall

- **WHEN** an opening names a wall that is not on its storey
- **THEN** the checks report an ERROR against the opening

#### Scenario: Zero-length wall

- **WHEN** a wall's start and end points are the same
- **THEN** the checks report an ERROR against the wall

## ADDED Requirements

### Requirement: Roof windows belong to a roof plane on their storey

Each roof window's `roofPlaneId` SHALL name a plane of a roof on the same storey. Naming anything
else, including a wall or a roof's own id, SHALL be an ERROR against the roof window.

#### Scenario: Missing plane

- **WHEN** a roof window names a plane that is on another storey
- **THEN** an ERROR "roofPlaneId … is not a roof plane on this storey" is reported against it

#### Scenario: Naming the roof

- **WHEN** a roof window's `roofPlaneId` is the id of a roof rather than one of its planes
- **THEN** the same ERROR is reported

### Requirement: Roof windows fit their plane

A roof window's rectangle SHALL lie within its plane's outline at both faces of the plane. In the
plane's frame, the rectangle SHALL lie inside the plane's profile outline (the underside), and
inside that outline moved `thickness × tan(pitch)` up the slope (the top surface, because the
plane's edges are plumb). An ERROR SHALL say which face it leaves and by how much.

#### Scenario: Past the ridge

- **WHEN** a roof window's `offsetUpSlope` plus `height` is beyond the plane's slope length at the
  ridge
- **THEN** an ERROR against the roof window says it leaves the plane

#### Scenario: Leaving only at the top surface

- **WHEN** a roof window's bottom edge is 20 mm up the slope from its plane's downhill edge, on a
  200 mm plane at 45°, where the top surface starts 200 mm up the slope from the underside's edge
- **THEN** an ERROR against the roof window says it leaves the plane's top surface by 180 mm

#### Scenario: Well inside

- **WHEN** a roof window lies 300 mm or more from every edge of its plane
- **THEN** no fit ERROR is reported

### Requirement: Roof windows on one plane do not overlap

Two roof windows on the same plane SHALL NOT overlap: their rectangles in the plane's frame SHALL
NOT share any area. An overlap SHALL be an ERROR against both.

#### Scenario: Side by side, touching

- **WHEN** two 780 mm roof windows on one plane are at `offsetAlongEaves` 0 and 780 at the same
  `offsetUpSlope`
- **THEN** no overlap is reported

#### Scenario: Overlapping

- **WHEN** they are at `offsetAlongEaves` 0 and 700
- **THEN** an ERROR is reported against both roof windows
