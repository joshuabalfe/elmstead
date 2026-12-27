# model-checks Specification

## Purpose

Cross-element rules that the schema cannot express, run on the validated model before any output is
written (`src/checks/`). So far these cover door and window components, and doorways.

## Requirements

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

### Requirement: A doorway has no leaf

A door with `doorway: true` SHALL NOT have a `componentId` or a `swing`, because it has no leaf or handing.

#### Scenario: Doorway with a swing

- **WHEN** a door has `doorway: true` and a `swing`
- **THEN** an ERROR "a doorway has no component or swing" is reported against the door

### Requirement: Windows leave room for glass

For each window, roof window or dormer window with a design, twice the frame width plus the
glazing bars SHALL be less than the window's width across and its height up. The bars count as
(panes − 1) × bar width in each direction; across, the panes are the widest row's columns —
the longest `rowColumns` entry when present, else `columns`. A roof window's height is measured
up the slope; a dormer window's height is vertical, in its front wall.

#### Scenario: Frame and bars too wide

- **WHEN** a 300 mm wide window uses a design with a 100 mm frame and three columns of panes with 60 mm bars
- **THEN** an ERROR against the window says the frame and bars leave no glass across

#### Scenario: Roof window too short for its frame

- **WHEN** a roof window 150 mm high up the slope uses a design with a 100 mm frame
- **THEN** an ERROR against the roof window says the frame and bars leave no glass up

#### Scenario: Dormer window too narrow for its frame

- **WHEN** a dormer window 150 mm wide uses a design with a 100 mm frame
- **THEN** an ERROR against the dormer's window says the frame and bars leave no glass across

#### Scenario: A row wider than columns

- **WHEN** a 1200 mm wide window's design has two columns but a `rowColumns` entry of 21 panes
  with 60 mm bars and the default frame
- **THEN** an ERROR against the window says the frame and the bars between 21 panes leave no
  glass across

#### Scenario: Rows narrower than columns

- **WHEN** a 1200 mm wide window's design has three columns with 600 mm bars but every
  `rowColumns` entry is a single pane
- **THEN** no error: the rows' own single pane leaves glass across, and `columns` invents no bars

### Requirement: Glazed doors leave room for glass

For each door whose design has glazing, its two stiles (`railWidth`, 100 mm when omitted) plus the
glazing bars SHALL be less than the leaf's width, and its solid lower leaf (`solidHeight`, the
rail width when omitted) plus the head rail (`railWidth`) plus the bars SHALL be less than the
leaf's height. Bars count as (panes − 1) × bar width in
each direction. The leaf is the opening after its design's frame. A sliding door's glazing columns
are its leaves, so across SHALL be tested against the NARROWEST leaf, measured with the same
snapped leaf widths the division builds (the columns' ratios share the leaf width, with no bars
between leaves, the last leaf snapped to the edge); up is unchanged, rows and their bars applying
within each leaf. Across SHALL also count the bars of the leaf's own widest row: each row divides
by its `rowColumns` entry where present, else by `columns` on a non-sliding door or a single pane
on a sliding leaf. The width in the across message SHALL round to whole mm.

#### Scenario: Glazed door too narrow

- **WHEN** a 250 mm wide door uses a glazing design with 100 mm stiles and two columns of panes with 60 mm bars
- **THEN** an ERROR against the door says the stiles and bars leave no glass across

#### Scenario: Glazed door too short

- **WHEN** a 900 mm high door uses a glazing design with a 800 mm solid lower leaf and a 100 mm head rail
- **THEN** an ERROR against the door says the solid leaf and head rail leave no glass up

#### Scenario: Glazed door with room for glass

- **WHEN** a 900 × 2100 door uses a design with a 900 mm solid lower leaf, three columns of panes and 60 mm bars
- **THEN** no ERROR is reported

#### Scenario: Sliding door's narrowest leaf too narrow

- **WHEN** a sliding door 900 mm wide uses a design with four equal columns and a 60 mm frame
- **THEN** an ERROR against the door says the stiles leave no glass across in its narrowest leaf
  (195 mm, less than the 200 mm of stiles)

#### Scenario: Sliding check and division agree at the no-glass boundary

- **WHEN** a sliding door's fractional column ratios place its narrowest leaf at the stiles' width
  up to float drift
- **THEN** the check errors exactly when the division leaves the door plain, and the message's
  width is whole mm

### Requirement: Checks gate the build

`build` SHALL run the model checks before writing any output and SHALL write nothing if they report
an ERROR. `render` SHALL run the model checks before writing any plan and SHALL write nothing if
they report an ERROR.

#### Scenario: Failing check

- **WHEN** any model check reports an ERROR
- **THEN** no file in `out/` is written or changed by that command

#### Scenario: Render refuses an invalid model

- **WHEN** `render` runs on a model with a check ERROR
- **THEN** no plan or snapshot is written and the command exits 1

### Requirement: Unique ids across the model

Every id-bearing node SHALL have an id unique across the project, site, building, storeys, walls,
openings, slabs, rooms, stairs, stair flights, stair landings, stair winders, railings, furnishings,
roofs, roof planes, dormers, beams, trusses, gutters, downpipes and components. A duplicate SHALL be an ERROR against
that id whose message names both kinds involved.

#### Scenario: Element and component share an id

- **WHEN** a window component and a wall have the same id
- **THEN** the checks report an ERROR against that id saying it is used by a wall and a window component

#### Scenario: Duplicate room ids

- **WHEN** two rooms on one storey have the same id
- **THEN** the checks report an ERROR against that id saying it is used by two rooms, instead of writing IFC with duplicate GlobalIds

#### Scenario: Duplicate component ids

- **WHEN** a door component and a window component share an id
- **THEN** the checks report an ERROR "component id is used twice" against that id

#### Scenario: Flight and wall share an id

- **WHEN** a stair flight and a wall have the same id
- **THEN** the checks report an ERROR against that id saying it is used by a wall and a stair flight

#### Scenario: Duplicate landing ids

- **WHEN** two stair landings have the same id
- **THEN** the checks report an ERROR against that id saying it is used by two stair landings

#### Scenario: Winder and flight share an id

- **WHEN** a stair winder and a stair flight have the same id
- **THEN** the checks report an ERROR against that id saying it is used by a stair winder and a stair flight

#### Scenario: Railing and wall share an id

- **WHEN** a railing and a wall have the same id
- **THEN** the checks report an ERROR against that id saying it is used by a wall and a railing

#### Scenario: Furnishing and room share an id

- **WHEN** a furnishing and a room have the same id
- **THEN** the checks report an ERROR against that id saying it is used by a room and a furnishing

#### Scenario: Roof plane and slab share an id

- **WHEN** a roof plane and a slab have the same id
- **THEN** the checks report an ERROR against that id saying it is used by a slab and a roof plane

#### Scenario: Roof and its plane share an id

- **WHEN** a roof and one of its planes have the same id
- **THEN** the checks report an ERROR against that id saying it is used by a roof and a roof plane

#### Scenario: Beam and truss share an id

- **WHEN** a beam and a truss have the same id
- **THEN** the checks report an ERROR against that id saying it is used by a beam and a truss

#### Scenario: Gutter and wall share an id

- **WHEN** a gutter and a wall have the same id
- **THEN** the checks report an ERROR against that id saying it is used by a wall and a gutter

#### Scenario: Downpipe and gutter share an id

- **WHEN** a downpipe and a gutter have the same id
- **THEN** the checks report an ERROR against that id saying it is used by a gutter and a downpipe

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

### Requirement: Openings fit their wall

An opening SHALL fit wholly within its wall: the offset plus its width SHALL NOT exceed the wall
length, and its sill height plus its height SHALL NOT exceed the wall's top over the opening's whole
width — the flat `height`, or for a pitched wall the lowest point of its `profile` top edge across
that width. A window with a reveal SHALL also fit at its splayed face, where it is wider at both jambs.

#### Scenario: Opening past the wall end

- **WHEN** an opening's `offsetAlongWall` plus `width` is greater than the wall length
- **THEN** the checks report an ERROR against the opening

#### Scenario: Opening above the wall top

- **WHEN** an opening's `sillHeight` plus `height` is greater than the wall height
- **THEN** the checks report an ERROR against the opening

#### Scenario: Reveal past the wall start

- **WHEN** a window with a 45° reveal in a 400 mm wall has an `offsetAlongWall` of 100
- **THEN** the checks report an ERROR against the window that it is 100 mm past the wall start

#### Scenario: Opening above a pitched top near the eaves

- **WHEN** a window's sill height plus height exceeds the lowest point of a pitched wall's top edge across the window's width
- **THEN** the checks report an ERROR against the window

#### Scenario: Opening fits under a pitched top

- **WHEN** a window's sill height plus height is at or below the lowest point of a pitched wall's top edge across the window's whole width
- **THEN** the checks report no ERROR for that window

### Requirement: Openings on one wall do not overlap

Two openings on the same wall SHALL NOT overlap in both their plan outline and their vertical
extent. A window's plan outline SHALL include its splayed reveal. An overlap SHALL be an ERROR
against both openings.

#### Scenario: Two openings cut the same wall volume

- **WHEN** two windows on one wall share part of their width and part of their height range
- **THEN** the checks report an ERROR against both openings

#### Scenario: Reveals overlap at the face

- **WHEN** two windows at the same height are 300 mm apart on a 400 mm wall and both have a 45° reveal on the same face
- **THEN** the checks report an ERROR against both windows, because their 200 mm splays meet at that face

#### Scenario: Reveals on opposite faces

- **WHEN** two windows at the same height are 300 mm apart on a 400 mm wall, one with a 45° reveal on the left face and one on the right
- **THEN** the checks report no overlap, because each 200 mm splay stops short of the other window's square half

### Requirement: Outlines are simple polygons

Every room, slab, stair landing and roof plane outline SHALL have at least three distinct points,
SHALL NOT repeat any point, SHALL NOT repeat the first point at the end, SHALL have non-zero area
and SHALL NOT self-intersect. Edges SHALL NOT cross, touch a non-adjacent edge or overlap
collinearly, and adjacent edges SHALL NOT double back over each other. A violation SHALL be an
ERROR against the outline's element.

#### Scenario: Self-intersecting room

- **WHEN** a room outline crosses itself
- **THEN** the checks report an ERROR against the room

#### Scenario: Repeated point

- **WHEN** a slab outline repeats a point, including at a non-adjacent position
- **THEN** the checks report an ERROR against the slab

#### Scenario: Vertex on a non-adjacent edge

- **WHEN** an outline has a vertex lying on an edge it is not adjacent to
- **THEN** the checks report an ERROR against the element

#### Scenario: Collinear overlapping edges

- **WHEN** two non-adjacent edges of an outline overlap along the same line
- **THEN** the checks report an ERROR against the element

#### Scenario: Adjacent edges double back

- **WHEN** an outline returns along an edge it has just traversed
- **THEN** the checks report an ERROR against the element

#### Scenario: Self-intersecting landing

- **WHEN** a stair landing outline crosses itself
- **THEN** the checks report an ERROR against the landing

#### Scenario: Repeated point in a landing

- **WHEN** a stair landing outline repeats a point
- **THEN** the checks report an ERROR against the landing

#### Scenario: Self-intersecting roof plane

- **WHEN** a roof plane outline crosses itself
- **THEN** the checks report an ERROR against the roof plane

### Requirement: Stairs join two storeys

Each stair's `toStoreyId` SHALL name a storey above its own. A stair SHALL NOT pass over a storey
whose slab or room floor lies beneath its plan footprint: that storey is a landing the stair could
reach, so the stair must name it. A storey sharing the containing storey's elevation is not passed
over; several storeys may share the target's elevation, and the stair may name any of them. A
missing, self-referencing or lower target SHALL be an ERROR against the stair.

#### Scenario: Unknown target storey

- **WHEN** a stair names a `toStoreyId` that is not in the model
- **THEN** the checks report an ERROR against the stair

#### Scenario: Target is the same storey

- **WHEN** a stair's `toStoreyId` is its containing storey
- **THEN** the checks report an ERROR against the stair

#### Scenario: Target is below

- **WHEN** a stair's target storey has a lower elevation than its containing storey
- **THEN** the checks report an ERROR against the stair

#### Scenario: Target skips a storey

- **WHEN** a stair on the ground storey names the second storey, and a first storey lies between
  them with floor beneath the stair's footprint
- **THEN** the checks report an ERROR against the stair

#### Scenario: Target passes over a storey whose floor is elsewhere

- **WHEN** a stair on the basement storey names the street, and a garden storey lies between them
  with its floor clear of the stair's footprint
- **THEN** the checks report no error for the target

#### Scenario: Two storeys share the next level

- **WHEN** a stair's containing storey has two storeys at the same next elevation above it, and
  the stair names either one
- **THEN** the checks report no error for the target

### Requirement: Stair segments alternate

A stair SHALL start with a flight or a winder and SHALL have no two adjacent landings. A winder
SHALL be the first or the last segment, or both; a winder that is neither SHALL be an ERROR. A first
winder SHALL be followed by a flight, and a last winder SHALL be preceded by a flight. A stair SHALL
end with a flight, a winder, or with a top landing one riser below the storey it climbs to. Each
flight SHALL have a non-zero plan run. A violation SHALL be an ERROR against the stair. The schema
already rejects a flight or winder with fewer than two risers, so the checks do not repeat that rule.

#### Scenario: Starts with a landing

- **WHEN** a stair's first segment is a landing
- **THEN** the checks report an ERROR against the stair

#### Scenario: Ends with a top landing

- **WHEN** a stair's last segment is a landing whose boundary meets the last flight's end
- **THEN** the checks report no error

#### Scenario: Adjacent landings

- **WHEN** a stair has two landing segments in a row
- **THEN** the checks report an ERROR against the stair

#### Scenario: Zero-length flight

- **WHEN** a flight's start and end points are the same
- **THEN** the checks report an ERROR against the stair

#### Scenario: Starts with a winder

- **WHEN** a stair's first segment is a winder and its second is a flight
- **THEN** the checks report no error for the segment order

#### Scenario: Winder after a landing

- **WHEN** a winder is the third segment of a stair, after a flight and a landing
- **THEN** the checks report an ERROR against the stair because a closing winder must be preceded by a flight

#### Scenario: Winder is the last segment

- **WHEN** a stair's last segment is a winder preceded by a flight
- **THEN** the checks report no error for the segment order

#### Scenario: Winder in the middle

- **WHEN** a winder is between two flights
- **THEN** the checks report an ERROR against the stair because a winder must be first or last

#### Scenario: Winders at both ends

- **WHEN** a stair is a winder, a flight and a winder
- **THEN** the checks report no error for the segment order

#### Scenario: A winder alone

- **WHEN** a stair's only segment is a winder
- **THEN** the checks report an ERROR against the stair because a first winder must be followed by a flight

### Requirement: Stair landings connect their flights

Each landing SHALL meet the previous flight's end and, when there is a flight after it, the next
flight's start: both points SHALL lie on the landing outline's boundary within 1 mm. A landing that
does not meet its flights SHALL be an ERROR against the landing.

#### Scenario: Flight misses the landing

- **WHEN** a flight ends 100 mm away from the next landing's boundary
- **THEN** the checks report an ERROR against the landing

#### Scenario: Top landing misses its flight

- **WHEN** a top landing's boundary lies 100 mm from the last flight's end
- **THEN** the checks report an ERROR against the landing

#### Scenario: Flights meet the landing

- **WHEN** the previous flight's end and the next flight's start both lie on the landing boundary
- **THEN** the checks report no ERROR for that landing

### Requirement: Pitched profile spans the wall

A pitched wall's `profile` top edge SHALL span the wall: its first point's `along` SHALL be 0 and its
last point's `along` SHALL equal the wall's length. A profile that stops short of either end SHALL be
an ERROR against the wall.

#### Scenario: Profile stops short of the wall end

- **WHEN** a wall's profile last `along` is less than the wall length
- **THEN** the checks report an ERROR against the wall

#### Scenario: Profile does not start at the wall start

- **WHEN** a wall's profile first `along` is greater than 0
- **THEN** the checks report an ERROR against the wall

#### Scenario: Profile spans the wall

- **WHEN** a wall's profile runs from `along: 0` to `along` equal to the wall length
- **THEN** the checks report no ERROR for that wall

### Requirement: Railing runs

Each railing SHALL have a non-zero plan run. A zero-length railing SHALL be an ERROR against the
railing.

#### Scenario: Zero-length railing

- **WHEN** a railing's start and end points are the same
- **THEN** the checks report an ERROR against the railing

### Requirement: Winder outline and pivot

A winder's outline SHALL have at least three distinct points and SHALL be strictly convex: no three
consecutive points in a line. Its `pivot` SHALL be a point of the outline and its `entry` an adjacent point, so the other
point beside the pivot is its exit. A violation SHALL be an ERROR against the winder.

#### Scenario: Pivot off the outline

- **WHEN** a winder's pivot is not one of its outline's points
- **THEN** the checks report an ERROR against the winder

#### Scenario: Entry not beside the pivot

- **WHEN** a winder's entry is an outline point that is not next to its pivot
- **THEN** the checks report an ERROR against the winder

#### Scenario: Concave outline

- **WHEN** a winder's outline has a reflex corner
- **THEN** the checks report an ERROR against the winder

#### Scenario: Collinear point

- **WHEN** a winder's outline has a point in the middle of one of its edges
- **THEN** the checks report an ERROR against the winder

#### Scenario: Valid square winder

- **WHEN** a winder's outline is a square, its pivot is one corner and its entry is a neighbouring corner
- **THEN** the checks report no error for the winder

### Requirement: Winders meet their flight

The flight after an opening winder SHALL start on the winder's exit edge, the outline's edge from its
`pivot` to its exit point: both ends of its start edge SHALL lie on that edge within 1 mm, and the
flight SHALL run away from the outline. The flight before a closing winder SHALL end on the winder's
entry edge, the outline's edge from its `pivot` to its entry point: both ends of its end edge SHALL
lie on that edge within 1 mm, and the flight SHALL run into the outline. A flight that does not SHALL
be an ERROR against the winder.

#### Scenario: Flight misses the exit edge

- **WHEN** the flight after a winder starts 100 mm from the winder's exit edge
- **THEN** the checks report an ERROR against the winder

#### Scenario: Flight overhangs the exit edge

- **WHEN** the flight after a winder is wider than the exit edge, so its start edge runs past the edge's end
- **THEN** the checks report an ERROR against the winder

#### Scenario: Flight runs back into the winder

- **WHEN** the flight after a winder starts on the exit edge but heads into the winder's outline
- **THEN** the checks report an ERROR against the winder

#### Scenario: Flight fits the exit edge

- **WHEN** the flight after a winder starts at the middle of the exit edge, is as wide as the edge and heads away from the outline
- **THEN** the checks report no ERROR for the winder

#### Scenario: Narrower flight

- **WHEN** the flight after a winder is narrower than the exit edge and starts on it
- **THEN** the checks report no ERROR for the winder

#### Scenario: Flight before a closing winder misses the entry edge

- **WHEN** the flight before a closing winder ends 100 mm from the winder's entry edge
- **THEN** the checks report an ERROR against the winder

#### Scenario: Flight before a closing winder overhangs the entry edge

- **WHEN** the flight before a closing winder is wider than the entry edge, so its end edge runs past the edge's end
- **THEN** the checks report an ERROR against the winder

#### Scenario: Flight before a closing winder runs away from it

- **WHEN** the flight before a closing winder ends on the entry edge but heads away from the winder's outline
- **THEN** the checks report an ERROR against the winder

#### Scenario: Flight fits a closing winder's entry edge

- **WHEN** the flight before a closing winder ends at the middle of the entry edge, is as wide as the edge and heads into the outline
- **THEN** the checks report no ERROR for the winder

#### Scenario: Both winders met

- **WHEN** a stair is a winder, a flight that fits its exit edge, and a winder whose entry edge the flight fits
- **THEN** the checks report no ERROR against either winder

### Requirement: Roof eaves have a direction

A roof plane whose eaves `start` and `end` are the same point SHALL be an ERROR against the plane,
because the line gives no direction for the slope.

#### Scenario: Zero-length eaves

- **WHEN** a roof plane's eaves start and end at (0, 0)
- **THEN** the checks report an ERROR against the plane saying its eaves line has no length

### Requirement: Roof planes meet at shared edges

Within one roof, when two planes' outlines share an edge (the same two endpoints, in either order),
their undersides SHALL be within 1 mm of each other at both endpoints. A mismatch SHALL be an ERROR
against the later plane, naming the other plane and the height difference. Planes of different
roofs, and edges that only partly overlap, SHALL NOT be compared.

#### Scenario: Gable ridge meets

- **WHEN** a roof's front and rear planes share the ridge edge and both reach 3200 mm there
- **THEN** the checks report nothing for the ridge

#### Scenario: Mistyped pitch at the ridge

- **WHEN** a roof's rear plane reaches 3100 mm at the ridge edge it shares with a front plane that
  reaches 3200 mm
- **THEN** the checks report an ERROR against the rear plane naming the front plane and a 100 mm
  difference

#### Scenario: Planes of different roofs

- **WHEN** two planes in different roofs share an edge at different heights
- **THEN** the checks do not compare them

### Requirement: Furnishings stay out of walls

A furnishing's footprint SHALL NOT overlap the body of any wall on its storey. A furnishing that
only touches a wall face SHALL be allowed. An overlap SHALL be an ERROR against the furnishing that
names the wall.

#### Scenario: Bed through a wall

- **WHEN** a bed's footprint extends 100 mm into a wall's body
- **THEN** the checks report an ERROR against the bed naming that wall

#### Scenario: Basin against a wall

- **WHEN** a wash basin's back edge lies exactly on a wall's face
- **THEN** the checks report nothing for it

#### Scenario: Rotated furnishing

- **WHEN** a sofa rotated 30 degrees has a corner inside a wall's body
- **THEN** the checks report an ERROR against the sofa naming that wall

#### Scenario: Furnishing beside a wall on another storey

- **WHEN** a furnishing's footprint overlaps in plan a wall that belongs to a different storey
- **THEN** the checks report nothing for it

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

### Requirement: A dormer's roof meets the host roof

A dormer's lowest back edge SHALL meet the host plane's top surface there within 1 mm: the back eave
for a shed roof, and the eave for a gabled one. Above it the dormer does not run into the roof;
below it the roof cuts into the host roof. Either SHALL be an ERROR against the dormer, and the
dormer has no back wall. A gabled roof runs on behind the opening until its ridge meets the host
plane's top surface, and that meeting SHALL lie inside the plane's top surface; a ridge that would
meet it beyond the plane, such as above the host's ridge, SHALL be an ERROR against the dormer.

#### Scenario: Shed roof too low

- **WHEN** a shed dormer's back eave is 100 mm below the host plane's top surface at the back edge
- **THEN** an ERROR against the dormer says its roof does not meet the host roof: its lowest back
  edge is 100 mm below it

#### Scenario: Shed roof too high

- **WHEN** a shed dormer's back eave is 100 mm above the host plane's top surface at the back edge
- **THEN** an ERROR against the dormer says its roof does not meet the host roof

#### Scenario: Gabled eave at the surface

- **WHEN** a gabled dormer's eave meets the host plane's top surface at the back edge
- **THEN** no ERROR is reported; its roof runs on until its ridge meets the host roof

#### Scenario: Gabled ridge beyond the plane

- **WHEN** a gabled dormer's ridge would meet the host plane's top surface beyond the plane's
  outline
- **THEN** an ERROR against the dormer says its ridge meets the host roof that far beyond its
  plane's top surface

### Requirement: A dormer has room behind its front wall

A dormer's `depth` SHALL leave room behind its front wall: `depth·cos(hostPitch)` SHALL be greater
than `wallThickness`. A dormer too shallow for a cheek SHALL be an ERROR against the dormer.

#### Scenario: Too shallow

- **WHEN** a dormer with `depth` 100 has a 200 mm front wall on a 45° plane, so its plan depth is
  about 71 mm
- **THEN** an ERROR against the dormer says its depth leaves no room behind its front wall

#### Scenario: Deep enough

- **WHEN** a dormer with `depth` 1600 has a 100 mm front wall on a 45° plane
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
window's rectangle on the same plane. A shed dormer's rectangle is its opening; a gabled dormer's
runs on up the slope as far as its ridge meets the host's top surface, so it covers the roof behind
the opening too. An overlap SHALL be an ERROR against both elements.

#### Scenario: Dormer and roof window

- **WHEN** a dormer and a roof window on one plane share part of their rectangles
- **THEN** an ERROR is reported against both

#### Scenario: Roof window under a gabled roof

- **WHEN** a roof window on a plane lies behind a gabled dormer's opening, under the dormer's roof
  before its ridge meets the host roof
- **THEN** an ERROR is reported against both

#### Scenario: Two dormers side by side

- **WHEN** two dormers on one plane meet along one edge and share no area
- **THEN** no overlap is reported

#### Scenario: Two dormers overlapping

- **WHEN** two dormers on one plane share part of their rectangles
- **THEN** an ERROR is reported against both

### Requirement: Beams have a plan run

A beam's `start` and `end` SHALL define a plan run of more than 0 mm. A zero-length plan run SHALL
be an ERROR against the beam, because the section's orientation would be undefined.

#### Scenario: Zero-length beam

- **WHEN** a beam's `start` and `end` are the same point
- **THEN** an ERROR against the beam says it has no plan run

#### Scenario: Short beam

- **WHEN** a beam runs 1 mm in plan
- **THEN** no plan-run ERROR is reported

### Requirement: Trusses are well formed

A truss's `start` and `end` SHALL be distinct. Its `apex` SHALL lie on the segment from `start` to
`end` in plan, within 1 mm, and strictly between them. Its `apexTop` SHALL be above `baseTop`, and
`collarTop` SHALL be above `baseTop + depth` and below `apexTop`. A truss that fails SHALL be an
ERROR against it.

#### Scenario: Zero-span truss

- **WHEN** a truss's `start` and `end` are the same point
- **THEN** an ERROR against the truss says it has no span

#### Scenario: Apex off the line

- **WHEN** a truss's apex is 20 mm to one side of the line from its feet
- **THEN** an ERROR against the truss says its apex is not on the start–end line

#### Scenario: Apex outside the feet

- **WHEN** a truss's apex lies beyond its end foot
- **THEN** an ERROR against the truss says its apex is not between its feet

#### Scenario: Collar above the apex

- **WHEN** a truss's `collarTop` is 50 mm above `apexTop`
- **THEN** an ERROR against the truss says its collar is above the apex

#### Scenario: Collar at the apex

- **WHEN** a truss's `collarTop` equals its `apexTop`
- **THEN** an ERROR against the truss says the collar leaves no room between the chords

#### Scenario: Collar below the feet

- **WHEN** a truss's `collarTop` minus `depth` is at or below `baseTop`
- **THEN** an ERROR against the truss says its collar is at or below its feet

#### Scenario: Collar between the feet and apex

- **WHEN** a truss has `baseTop` 0, `depth` 150, `collarTop` 2400 and `apexTop` 2500
- **THEN** no collar-height ERROR is reported

#### Scenario: Flat truss

- **WHEN** a truss's `apexTop` equals its `baseTop`
- **THEN** an ERROR against the truss says its apex is not above its feet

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

### Requirement: Gutters are well formed

A gutter's `start` and `end` SHALL define a plan run of more than 0 mm. It SHALL drain to its `end`,
so `endBase` SHALL NOT be above `startBase`; a level gutter is allowed. Twice its `thickness` SHALL
be less than its `width`, and its `thickness` less than its `depth`. A gutter that fails SHALL be an
ERROR against it.

#### Scenario: Zero-length gutter

- **WHEN** a gutter's `start` and `end` are the same point
- **THEN** an ERROR against the gutter says it has no plan run

#### Scenario: Gutter rising to its outlet

- **WHEN** a gutter's `endBase` is above its `startBase`
- **THEN** an ERROR against the gutter says it rises towards its outlet

#### Scenario: Level gutter

- **WHEN** a gutter's `endBase` equals its `startBase`
- **THEN** no fall ERROR is reported

#### Scenario: Wall too thick

- **WHEN** a gutter is 120 mm wide with a 60 mm wall
- **THEN** an ERROR against the gutter says its wall leaves no channel

### Requirement: Downpipes are well formed

A downpipe's `top` SHALL be above its `bottom`. Twice its `thickness` SHALL be less than its
`diameter`. A downpipe that fails SHALL be an ERROR against it.

#### Scenario: Inverted downpipe

- **WHEN** a downpipe's `top` is at or below its `bottom`
- **THEN** an ERROR against the downpipe says it has no length

#### Scenario: Wall too thick

- **WHEN** a downpipe is 68 mm across with a 34 mm wall
- **THEN** an ERROR against the downpipe says its wall leaves no bore

### Requirement: A gutter's outlet is a hole it drains through

A gutter's `outletId`, when given, SHALL name a doorway on the gutter's own storey. The gutter's
`end` SHALL lie within the doorway's span along its wall and within one gutter `width` of the
wall's body, measured from either face whatever the wall's justification, so a gutter running along
a parapet may end beside the wall. The doorway's `sillHeight` SHALL lie between the gutter's inside floor
(`endBase + thickness`) and its top (`endBase + depth`) at `end`. A gutter that fails any of these
SHALL be an ERROR against the gutter. A gutter with no `outletId` SHALL NOT be checked against any
opening.

#### Scenario: Gutter drains through its hole

- **WHEN** a gutter's `end` is at its doorway's centre in the wall and the sill is above the
  gutter's floor and below its top
- **THEN** no outlet ERROR is reported

#### Scenario: Unknown outlet

- **WHEN** a gutter's `outletId` names no opening
- **THEN** an ERROR against the gutter says its outlet does not exist

#### Scenario: Outlet is a door

- **WHEN** a gutter's `outletId` names a door that is not a doorway
- **THEN** an ERROR against the gutter says its outlet is not a hole

#### Scenario: Outlet on another storey

- **WHEN** a gutter's `outletId` names a doorway on a different storey
- **THEN** an ERROR against the gutter says its outlet is not on its storey

#### Scenario: Hole has moved

- **WHEN** a gutter's `end` is 500 mm along the wall from its doorway's nearest edge
- **THEN** an ERROR against the gutter says it does not reach its outlet

#### Scenario: Hole below the gutter

- **WHEN** the doorway's `sillHeight` is below the gutter's inside floor at `end`
- **THEN** an ERROR against the gutter says its outlet is below its floor

#### Scenario: Hole above the gutter's top

- **WHEN** the doorway's `sillHeight` is above the gutter's top at `end`
- **THEN** an ERROR against the gutter says its outlet is above its top

#### Scenario: No outlet given

- **WHEN** a gutter has no `outletId`
- **THEN** no outlet check is made

### Requirement: A downpipe stands under its hole

A downpipe's `outletId`, when given, SHALL name a doorway on any storey. In plan, the downpipe's
`at` SHALL lie within the doorway's span along its wall, clear of the wall's body and within one
`diameter` of either of its faces. A downpipe that fails SHALL be an ERROR against it. A downpipe with no `outletId` SHALL NOT be
checked against any opening.

#### Scenario: Downpipe under its hole

- **WHEN** a downpipe stands just clear of either face of its doorway's wall, in line with the hole
- **THEN** no plan ERROR is reported

#### Scenario: Unknown outlet

- **WHEN** a downpipe's `outletId` names no opening
- **THEN** an ERROR against the downpipe says its outlet does not exist

#### Scenario: Outlet is a door

- **WHEN** a downpipe's `outletId` names a door that is not a doorway
- **THEN** an ERROR against the downpipe says its outlet is not a hole

#### Scenario: Pipe beside the hole

- **WHEN** a downpipe stands 500 mm along the wall from its doorway's nearest edge
- **THEN** an ERROR against the downpipe says it is not under its outlet

#### Scenario: Pipe inside the wall

- **WHEN** a downpipe stands within the wall's thickness
- **THEN** an ERROR against the downpipe says it is not clear of its wall

#### Scenario: No outlet given

- **WHEN** a downpipe has no `outletId`
- **THEN** no outlet check is made

### Requirement: A downpipe reaches its hole

A downpipe that names an `outletId` SHALL reach the hole in elevation: the doorway's `sillHeight`
plus its storey's elevation SHALL lie between the pipe's `bottom` and `top`, each with the pipe's
own storey's elevation added. A downpipe that fails SHALL be an ERROR against it.

#### Scenario: Downpipe on a lower storey

- **WHEN** a downpipe on the ground floor names a doorway on the attic and its top reaches the sill
- **THEN** the check uses the two storeys' elevations and reports no ERROR

#### Scenario: Pipe too short

- **WHEN** a downpipe's top is below its doorway's sill
- **THEN** an ERROR against the downpipe says it does not reach its outlet

### Requirement: Recesses belong to a wall on their storey

A recess's `wallId` SHALL name a wall on the same storey. A recess whose wall is missing, or on
another storey, SHALL be an ERROR against the recess.

#### Scenario: Unknown wall

- **WHEN** a recess's `wallId` names no wall
- **THEN** check reports an ERROR against the recess saying its wall is not on the storey

#### Scenario: Wall on another storey

- **WHEN** a recess on the ground floor names a first-floor wall
- **THEN** check reports an ERROR against the recess

### Requirement: Recesses fit their wall

A recess SHALL lie within its wall's length (`offsetAlongWall` plus `width` at most the wall's length)
and below the wall's top edge over its whole width (`sillHeight` plus `height` at most the lowest
top edge there). Its `depth` SHALL be less than the wall's thickness: a recess that goes through is
an opening.

#### Scenario: Recess past the end of the wall

- **WHEN** a recess on a 4000 mm wall starts at 3500 mm and is 700 mm wide
- **THEN** check reports an ERROR against the recess saying it runs past the end of its wall

#### Scenario: Recess above a pitched wall's top edge

- **WHEN** a recess on a gable wall is taller than the wall's top edge at its lower end
- **THEN** check reports an ERROR against the recess saying it rises above the wall

#### Scenario: Recess as deep as the wall

- **WHEN** a recess is 250 mm deep in a 250 mm wall
- **THEN** check reports an ERROR against the recess saying it is as deep as its wall, and that a hole through a wall is an opening

#### Scenario: Recess that fits

- **WHEN** a recess 700 mm wide, 200 mm deep and 2400 mm high stands on the floor of a 450 mm wall 4000 mm long and 2400 mm high
- **THEN** check reports no problem with it

### Requirement: Recesses on one wall do not overlap

Two recesses on the same face of a wall SHALL NOT overlap along the wall where their heights also
overlap. Recesses on opposite faces MAY overlap. A recess SHALL NOT overlap an opening on its wall.

#### Scenario: Overlapping recesses on one face

- **WHEN** two recesses on the left face of a wall cover the same 300 mm along the wall at the same height
- **THEN** check reports an ERROR against the later recess naming the other

#### Scenario: Recesses on opposite faces

- **WHEN** a recess on the left face and one on the right face cover the same stretch of one wall
- **THEN** check reports no overlap

#### Scenario: Recess over a window

- **WHEN** a recess and a window on the same wall overlap along the wall and in height
- **THEN** check reports an ERROR against the recess naming the window

#### Scenario: Recess beside a window

- **WHEN** a recess and a window on the same wall touch at one edge and do not overlap
- **THEN** check reports no overlap

### Requirement: Chimneys are well formed

A chimney's `start` and `end` SHALL define a plan run of more than 0 mm, and its `top` SHALL be
above its `bottom`. A cap SHALL be shallower than the stack's height, and its pots SHALL fit along
the run. A chimney that fails any of these SHALL be an ERROR against it.

#### Scenario: Zero-length chimney

- **WHEN** a chimney's `start` and `end` are the same point
- **THEN** an ERROR against the chimney says it has no plan run

#### Scenario: Inverted chimney

- **WHEN** a chimney's `top` is below its `bottom`
- **THEN** an ERROR against the chimney says its top is below its bottom

#### Scenario: Cap as deep as the stack

- **WHEN** a chimney's `cap.thickness` is at least its `top` − `bottom`
- **THEN** an ERROR against the chimney says the cap leaves no body below it

#### Scenario: Pots wider than the run

- **WHEN** a chimney's pots, at their `count` × `diameter`, do not fit along its run
- **THEN** an ERROR against the chimney says the pots do not fit

#### Scenario: Chimney reaching below its storey

- **WHEN** a chimney's `bottom` is below its storey's floor and its `top` above it
- **THEN** no well-formedness ERROR is reported for it

### Requirement: A canopy fits its wall

A canopy's `wallId` SHALL name a wall on its own storey. Its run SHALL fit the wall's end:
`offsetAlongWall + width` at most the wall's length; the board MAY overrun the wall's start onto an
adjoining coplanar face (a negative `offsetAlongWall`), as a surround's band may. Its `face` SHALL be an outside face: no room
beside it over its run, sampled at the run's ends and middle. Its silhouette on that face — the board's band from `bottom` up by `depth`,
and each corbel's rectangle from `bottom − drop` up to `bottom` — SHALL clear every opening and
recess on that face, on its own storey and on every storey whose wall lies on the same plan line
and face (the facade continues across storeys, and a hood may hang below its own floor). Its board
top (`bottom + depth`) SHALL be below the wall's top edge over its
run (the pitched profile's top edge where the wall has one). A canopy that fails any of these SHALL
be an ERROR against it.

#### Scenario: Canopy on another storey's wall

- **WHEN** a canopy's `wallId` names a wall on another storey
- **THEN** an ERROR against the canopy says its wall is not on its storey

#### Scenario: Canopy past the wall's end

- **WHEN** a canopy's `offsetAlongWall + width` exceeds its wall's length
- **THEN** an ERROR against the canopy says it does not fit the wall

#### Scenario: Board overrunning the wall's start

- **WHEN** a canopy's `offsetAlongWall` is negative and its silhouette clashes with nothing
- **THEN** no fit ERROR is reported for it

#### Scenario: Canopy on an internal face

- **WHEN** a room lies beside a canopy's face over its run
- **THEN** an ERROR against the canopy says its face is not an outside face

#### Scenario: Room beside part of the run

- **WHEN** a room lies beside only part of a canopy's run, on its face
- **THEN** an ERROR against the canopy says its face is not an outside face

#### Scenario: Canopy over an opening's head

- **WHEN** a canopy's board band overlaps an opening on its face
- **THEN** an ERROR against the canopy says it overlaps the opening

#### Scenario: Corbel over glass

- **WHEN** a corbel's rectangle overlaps an opening on its face
- **THEN** an ERROR against the canopy says a corbel overlaps the opening

#### Scenario: Corbel over a lower storey's glass

- **WHEN** a canopy hangs below its storey's floor and a corbel's rectangle overlaps an opening on
  a collinear wall of a lower storey, on the same face
- **THEN** an ERROR against the canopy says a corbel overlaps the opening

#### Scenario: Canopy above the wall top

- **WHEN** a canopy's `bottom + depth` is at or above its wall's top edge over its run
- **THEN** an ERROR against the canopy says it does not stay below the wall top

#### Scenario: Canopy above a door head

- **WHEN** a canopy's underside is above the head of every opening and recess it spans on its face
- **THEN** no fit ERROR is reported for it

### Requirement: Canopies are well formed

A canopy's corbels SHALL fit under its board: `2 × inset + 2 × width` at most the canopy's `width`
(the two consoles SHALL NOT overlap each other), and their `projection` at most the board's. A
canopy that fails either SHALL be an ERROR against it.

#### Scenario: Corbels wider than the board

- **WHEN** a canopy's `2 × corbels.inset + 2 × corbels.width` exceeds its `width`
- **THEN** an ERROR against the canopy says the corbels do not fit

#### Scenario: Corbels projecting past the board

- **WHEN** a canopy's `corbels.projection` exceeds its `projection`
- **THEN** an ERROR against the canopy says the corbels project past the board

#### Scenario: Flush corbels

- **WHEN** a canopy's `corbels.projection` equals its `projection` and `inset` is 0
- **THEN** no well-formedness ERROR is reported for it

### Requirement: Rolling doors have no glazing

A door with `rolling: true` whose design has `glazing` SHALL be an ERROR against the door: a
slatted curtain has no glass, and the glazing would be silently ignored.

#### Scenario: Rolling door with a glazed design

- **WHEN** a door has `rolling: true` and its design has `glazing`
- **THEN** an ERROR against the door says a rolling door's design has no glazing

#### Scenario: Rolling door with a plain design

- **WHEN** a door has `rolling: true` and its design has a frame and no glazing
- **THEN** no ERROR is reported

### Requirement: A surround fits its wall

A surround's `wallId` SHALL name a wall on its own storey. Its inner rectangle SHALL fit the wall:
`offsetAlongWall + width` at most the wall's length; the band itself MAY run past the wall's ends
into an adjoining wall. Its `face` SHALL be an outside face: no room beside it over its inner run.
Its strips — each jamb, the head, and a bottom band when `sillHeight` is above 0 — SHALL clear every
opening and recess on that face; touching an opening's edge SHALL be allowed, the band framing it.
A surround that fails any of these SHALL be an ERROR against it.

#### Scenario: Surround on another storey's wall

- **WHEN** a surround's `wallId` names a wall on another storey
- **THEN** an ERROR against the surround says its wall is not on its storey

#### Scenario: Inner rectangle past the wall's end

- **WHEN** a surround's `offsetAlongWall + width` exceeds its wall's length
- **THEN** an ERROR against the surround says it does not fit the wall

#### Scenario: Band dying into a neighbour

- **WHEN** a surround's band runs past its wall's start but its inner rectangle fits
- **THEN** no fit ERROR is reported for it

#### Scenario: Surround on an internal face

- **WHEN** a room lies beside a surround's face over its inner run
- **THEN** an ERROR against the surround says its face is not an outside face

#### Scenario: Band over an opening

- **WHEN** a surround's jamb, head or bottom band overlaps an opening on its face
- **THEN** an ERROR against the surround says the band overlaps the opening

#### Scenario: Band framing an opening

- **WHEN** a surround's inner rectangle is an opening's rectangle and its strips only touch its
  edges
- **THEN** no fit ERROR is reported for it

### Requirement: Door leaf fits its wall

A door that sets `leafAt` SHALL be reported as an ERROR when its `setback` plus its body depth (70 mm with a frame, 50 mm without)
is more than its wall's thickness.

#### Scenario: Setback past the wall

- **WHEN** a rolling door with a framed design in a 350 mm wall sets `leafAt: { face: "left", setback: 350 }`
- **THEN** `check` reports an ERROR on the door saying its leaf stands 70 mm outside the 350 mm wall
