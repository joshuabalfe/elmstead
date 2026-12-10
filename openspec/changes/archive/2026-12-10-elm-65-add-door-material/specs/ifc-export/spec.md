# Spec Delta

## MODIFIED Requirements

### Requirement: Doors

A door that is not a doorway SHALL fill its opening with an `IfcDoor`. A door whose design has
glazing SHALL have a glazed leaf: 100 mm stiles, a 100 mm head rail and bars `barWidth` wide, all
50 mm deep and in the design's framing colour (`door` for a wood door, `doorPvc` for a pvc one); a
solid lower leaf up to the glazing's `solidHeight` (default 100 mm); and glass panes 20 mm deep,
centred in the leaf and glazing-coloured, in the grid the design's columns, rows and bar width
give. The framing and panes SHALL tile the leaf. Every other internal door SHALL have a four-panel
leaf: a framework of stiles, rails and muntins 100 mm wide and 50 mm deep, and one 20 mm deep panel
in each of two columns by two rows, centred in the framework's depth. The framework of a four-panel
leaf SHALL use the design's framing colour and its panels the design's panel colour (`doorPanel`
for wood, `doorPvcPanel` for pvc). Every other door's leaf SHALL be one 50 mm panel in the design's
framing colour. The framework, panels and panes SHALL NOT overlap, and their areas SHALL add up to
the leaf's. The panels SHALL be clear of every other style colour. A door is internal when, level
with the middle of the door, a room of its storey contains the point 100 mm beyond each face of
its wall. A door whose leaf is less than three rail widths wide or high SHALL NOT be panelled. A
glazed leaf too small for its stiles and bars SHALL be one 50 mm panel in the design's framing
colour. A door's `OperationType` SHALL be `SINGLE_SWING_LEFT` or `SINGLE_SWING_RIGHT`, following
the IFC4 convention of looking from the side it opens towards. A door that is not a doorway and has
no `swing` SHALL use `{ hinge: start, side: left }`.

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
- **THEN** the `IfcDoor` has 50 mm deep stiles, head rail and bars in the design's framing colour, a solid lower leaf, and 20 mm deep glass panes divided by the bars, the panes carry the glazing colour, and the pieces tile the leaf

#### Scenario: Glazed door too small for its glass

- **WHEN** a glazed door's leaf is 250 mm wide
- **THEN** the `IfcDoor`'s leaf is one 50 mm panel in the design's framing colour

#### Scenario: Door without glazing

- **WHEN** a door's design has no glazing
- **THEN** its leaf is the four-panel leaf of an internal door or one 50 mm panel, as before

#### Scenario: PVC door

- **WHEN** a door's design has `material: "pvc"`
- **THEN** its leaf framing and bars carry `doorPvc`, and any recessed panels carry `doorPvcPanel`

#### Scenario: Wood door unchanged

- **WHEN** a door's design omits `material` or has `material: "wood"`
- **THEN** its leaf carries the existing `door` and `doorPanel` colours

### Requirement: Display colours

Walls, slabs, doors, glazing, frames and bars, window sills, stair flights and stair landings,
ground slabs, paving slabs, railings, roof planes, beams, truss members, gutters and downpipes SHALL
carry `IfcStyledItem` surface colours. The colours only help tell elements apart and have no building
meaning. The sill, stair, ground, paving, railing, roof, structure, drainage, doorPvc and
doorPvcPanel colours SHALL each be at least 0.02 away in RGB distance from every other entry in
`STYLES`, so the viewer's `styleOf` recognises them as themselves rather than as a wall or a slab
and applies the right presentation for their entry.

#### Scenario: Viewer colours

- **WHEN** the IFC is opened in any viewer
- **THEN** walls, slabs, doors and glazing appear in distinct colours

#### Scenario: Sill colour

- **WHEN** the IFC is opened in any viewer
- **THEN** window sills appear white, like the window frames, distinct from walls, slabs, doors
  and glazing, and the viewer can still tell a sill from a frame

#### Scenario: Stair colours

- **WHEN** the IFC is opened in any viewer
- **THEN** stair flights and landings appear in a colour distinct from walls, slabs, doors and glazing

#### Scenario: Stair material is not recognised as a wall or slab

- **WHEN** the viewer's plan style looks for the wall and slab colours among a stair's material
- **THEN** it finds neither, so the classifier leaves the stair material alone instead of painting its tops charcoal or discarding them (the readability recolour is a separate shader, see `ifc-viewer`)

#### Scenario: Railing colour

- **WHEN** the IFC is opened in any viewer
- **THEN** railings appear in a colour distinct from walls, slabs, doors, glazing, stairs and ground

#### Scenario: Railing material is not recognised as a wall or slab

- **WHEN** the viewer's plan style looks for the wall and slab colours among a railing's material
- **THEN** it finds neither, so the classifier leaves the railing material alone

#### Scenario: Paving colour

- **WHEN** the IFC is opened in any viewer
- **THEN** paving slabs appear in a paving colour distinct from walls, concrete slabs, ground, doors and glazing

#### Scenario: Paving material is recognised as itself

- **WHEN** the viewer's plan style looks for the wall and slab colours among a paving slab's material
- **THEN** it finds neither, so it does not mistake the paving for a wall or a concrete slab, and discards its upward faces like any other slab's

#### Scenario: Roof colour

- **WHEN** the IFC is opened in any viewer
- **THEN** roof planes appear in a colour distinct from walls, slabs, doors, glazing, stairs, ground
  and railings

#### Scenario: Roof material is not recognised as a wall or slab

- **WHEN** the viewer's plan style looks for the wall and slab colours among a roof plane's material
- **THEN** it finds neither, so the classifier neither paints the roof's upward faces charcoal nor
  discards them

#### Scenario: Structure colour

- **WHEN** the IFC is opened in any viewer
- **THEN** beams and trusses appear in a structure colour distinct from walls, slabs, doors,
  glazing, stairs, ground, railings and roof planes

#### Scenario: Structure material is not recognised as a wall or slab

- **WHEN** the viewer's plan style looks for the wall and slab colours among a beam's or truss's
  material
- **THEN** it finds neither, so the classifier leaves the structural material alone

#### Scenario: Sill material is not recognised as a wall or slab

- **WHEN** the viewer's plan style looks for the wall and slab colours among a sill's material
- **THEN** it finds neither, so the classifier leaves the sill alone

#### Scenario: Drainage colour

- **WHEN** the IFC is opened in any viewer
- **THEN** gutters and downpipes appear in a drainage colour distinct from walls, slabs, doors,
  glazing, stairs, ground, railings, roof planes, beams and trusses

#### Scenario: Drainage material is not recognised as a wall or slab

- **WHEN** the viewer's plan style looks for the wall and slab colours among a gutter's or
  downpipe's material
- **THEN** it finds neither, so the classifier leaves the drainage material alone

#### Scenario: PVC door colour

- **WHEN** the IFC is opened in any viewer
- **THEN** PVC doors appear in a colour distinct from wooden doors, frames and sills

#### Scenario: PVC door material is recognised as itself

- **WHEN** the viewer looks for a displayed colour among a PVC door's material
- **THEN** it finds `doorPvc` or `doorPvcPanel`, so the blueprint draws the door as itself rather than as an unknown material
