# Spec Delta

## ADDED Requirements

### Requirement: External window sills

A window's external sill SHALL be one board in its `IfcWindow` body: 60 mm proud of the outer wall
face, 30 mm thick, embedded 20 mm, its top 1 mm below the opening's bottom, spanning the opening's
width at that face plus a 50 mm horn each side, in the `sill` colour. It SHALL NOT overlap the panes, frame or bars. A dormer
window's board SHALL sit on its front wall's outer face, the face at the front wall's local Z = 0,
and end 20 mm inside the wall.

#### Scenario: Sill dimensions

- **WHEN** a 1200 mm wide wall window has an external sill
- **THEN** its board is 1300 mm along the wall (the opening plus a 50 mm horn each side), 80 mm across it (20 mm embedded plus 60 mm proud)
  and 30 mm high, with its top 1 mm below the opening's bottom, so it does not share a plane with the
  wall's own sill face

#### Scenario: Dormer window sill

- **WHEN** a dormer window has an external sill
- **THEN** its board sits on the front wall's outer face, with the same dimensions, 60 mm proud of
  that face and 20 mm into the wall, and its top 1 mm below the window's `sillHeight`

#### Scenario: Dormer window low on its wall

- **WHEN** a dormer window's `sillHeight` is under 30 mm
- **THEN** its board is still written with the same dimensions, its underside below the front wall's base

### Requirement: Sill side inference

The outside face SHALL be the wall face without a room: a room on one side means the other face is
outside, no room on either side means the wall's right face, and rooms on both sides means no sill.

#### Scenario: Outside inferred from a room

- **WHEN** a wall window has a room on only one side of its wall
- **THEN** its sill board is on the other face

#### Scenario: No room modelled

- **WHEN** a wall window's wall has no room on either side
- **THEN** its sill board is on the wall's right face

#### Scenario: Splayed outside face

- **WHEN** a wall window's reveal splays to the outside face
- **THEN** its sill board spans the opening's widened extent at that face

#### Scenario: Internal window

- **WHEN** a wall window has a room on both sides of its wall
- **THEN** it has no sill board

### Requirement: Window sill property set

Every wall window and dormer window SHALL carry `Pset_WindowCommon` with the boolean property
`HasSillExternal`, TRUE when the sill board is written and FALSE otherwise, linked to the window by
`IfcRelDefinesByProperties`. Windows with the same value SHALL share one property set and one
relationship, each with a GlobalId derived from that value, and a set no window uses SHALL NOT be
written. A roof window SHALL NOT carry the property set.

#### Scenario: Sill property true

- **WHEN** a wall window's sill board is written
- **THEN** its `Pset_WindowCommon` has `HasSillExternal` TRUE

#### Scenario: Sill property false

- **WHEN** a window has `externalSill: false`
- **THEN** its `Pset_WindowCommon` has `HasSillExternal` FALSE and its body has no board

#### Scenario: Internal window property

- **WHEN** a wall window has rooms on both sides and no sill is written
- **THEN** its `Pset_WindowCommon` has `HasSillExternal` FALSE

#### Scenario: Roof window has no property set

- **WHEN** a roof window is exported
- **THEN** it has no `Pset_WindowCommon` and no sill board

#### Scenario: Shared property set

- **WHEN** a model has three windows with a sill board and one with `externalSill: false`
- **THEN** it has two `Pset_WindowCommon` sets, one TRUE linked to the three and one FALSE linked to the one

#### Scenario: Unused property set

- **WHEN** every window has a sill board
- **THEN** no FALSE property set is written

#### Scenario: Deterministic property set

- **WHEN** the same model is exported twice
- **THEN** its property sets and their `IfcRelDefinesByProperties` have the same GlobalIds both times

## MODIFIED Requirements

### Requirement: Windows

A window SHALL fill its opening with an `IfcWindow`: one 50 mm glass panel per pane, plus a 70 mm
deep box for each frame piece and glazing bar. These pieces SHALL NOT overlap. A window with an
external sill SHALL also carry the board described in _External window sills_.

#### Scenario: Window with glazing bars

- **WHEN** a window's design has a frame and a 3 × 2 grid of panes
- **THEN** the `IfcWindow` has six glass panels plus frame and bar boxes, and their areas add up to the opening's

#### Scenario: External sill

- **WHEN** a wall window has an external sill
- **THEN** its `IfcWindow` body contains the sill board, and the panes, frame and bars do not overlap it

#### Scenario: No sill

- **WHEN** a wall window has `externalSill: false`
- **THEN** its `IfcWindow` body has no sill board

### Requirement: Display colours

Walls, slabs, doors, glazing, frames and bars, window sills, stair flights and stair landings,
ground slabs, railings, roof planes, beams and truss members SHALL carry `IfcStyledItem` surface
colours. The colours only help tell elements apart and have no building meaning. The sill, stair,
ground, railing, roof and structure colours SHALL each be at least 0.02 away in RGB distance from
every other entry in `STYLES`, so the viewer's `styleOf` recognises them as themselves rather than
as a wall or a slab and patching their upward faces.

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
