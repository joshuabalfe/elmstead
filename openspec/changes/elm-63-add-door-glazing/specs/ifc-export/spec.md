# Spec Delta

## MODIFIED Requirements

### Requirement: Doors

A door that is not a doorway SHALL fill its opening with an `IfcDoor`. A door whose design has
glazing SHALL have a glazed leaf: 100 mm stiles, a 100 mm head rail and bars `barWidth` wide, all
50 mm deep and door-coloured; a solid lower leaf up to the glazing's `solidHeight` (default 100 mm);
and glass panes 20 mm deep, centred in the leaf and glazing-coloured, in the grid the design's
columns, rows and bar width give. The framing and panes SHALL tile the leaf. Every other internal
door SHALL have a four-panel leaf: a framework of stiles, rails and muntins 100 mm wide and 50 mm
deep, and one 20 mm deep panel in each of two columns by two rows, centred in the framework's
depth. The framework of a four-panel leaf SHALL use the door colour and its panels a darker panel
colour. Every other door's leaf SHALL be one 50 mm panel. The framework, panels and panes SHALL NOT
overlap, and their areas SHALL add up to the leaf's. The panels SHALL be clear of every other style
colour. A door is internal when, level with the middle of the door, a room of its storey contains
the point 100 mm beyond each face of its wall. A door whose leaf is less than three rail widths
wide or high SHALL NOT be panelled. A glazed leaf too small for its stiles and bars SHALL be one
50 mm panel. A door's `OperationType` SHALL be `SINGLE_SWING_LEFT` or `SINGLE_SWING_RIGHT`,
following the IFC4 convention of looking from the side it opens towards. A door that is not a
doorway and has no `swing` SHALL use `{ hinge: start, side: left }`.

#### Scenario: Door handing

- **WHEN** a door is viewed from the side it opens towards and its hinge is on the viewer's left
- **THEN** it is written as `SINGLE_SWING_LEFT`

#### Scenario: Internal door

- **WHEN** a door's wall has a room on each side of it
- **THEN** the `IfcDoor` has four 20 mm panels, recessed 15 mm from each face of the 50 mm framework, and its leaf area adds up to the panels plus the framework

#### Scenario: External door

- **WHEN** a door's wall has a room on only one side
- **THEN** the `IfcDoor`'s leaf is one 50 mm panel

#### Scenario: Wall with no room beside it

- **WHEN** a door's wall has no room on either side
- **THEN** the `IfcDoor`'s leaf is one 50 mm panel

#### Scenario: Door too small for its panels

- **WHEN** an internal door's leaf is 250 mm wide
- **THEN** the `IfcDoor`'s leaf is one 50 mm panel

#### Scenario: Glazed door

- **WHEN** a door's design has glazing
- **THEN** the `IfcDoor` has 50 mm deep, door-coloured stiles, head rail and bars, a solid lower leaf, and 20 mm deep glass panes divided by the bars, the panes carry the glazing colour, and the pieces tile the leaf

#### Scenario: Glazed door too small for its glass

- **WHEN** a glazed door's leaf is 250 mm wide
- **THEN** the `IfcDoor`'s leaf is one 50 mm panel

#### Scenario: Door without glazing

- **WHEN** a door's design has no glazing
- **THEN** its leaf is the four-panel leaf of an internal door or one 50 mm panel, as before
