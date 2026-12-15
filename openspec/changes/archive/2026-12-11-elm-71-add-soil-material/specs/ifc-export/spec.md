# Spec Delta

## MODIFIED Requirements

### Requirement: Display colours

Walls, slabs, doors, glazing, frames and bars, window sills, stair flights and stair landings,
ground slabs, paving slabs, grass slabs, soil slabs, railings, roof planes, beams, truss members,
gutters and downpipes SHALL carry `IfcStyledItem` surface colours. The colours only help tell
elements apart and have no building meaning. The sill, stair, ground, paving, grass, soil, railing,
roof, structure, drainage, doorPvc and doorPvcPanel colours SHALL each be at least 0.02 away in RGB
distance from every other entry in `STYLES`, so the viewer's `styleOf` recognises them as themselves
rather than as a wall or a slab and applies the right presentation for their entry.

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

#### Scenario: Grass colour

- **WHEN** the IFC is opened in any viewer
- **THEN** grass slabs appear in a grass colour distinct from walls, concrete slabs, ground, paving, stairs, doors and glazing

#### Scenario: Grass material is recognised as itself

- **WHEN** the viewer's plan style looks for the wall and slab colours among a grass slab's material
- **THEN** it finds neither, so it does not mistake the grass for a wall, a stair or a concrete slab, and discards its upward faces like any other slab's

#### Scenario: Soil colour

- **WHEN** the IFC is opened in any viewer
- **THEN** soil slabs appear in an earth-brown colour distinct from walls, concrete slabs, ground, paving, grass, stairs, doors and glazing

#### Scenario: Soil material is recognised as itself

- **WHEN** the viewer's plan style looks for the wall and slab colours among a soil slab's material
- **THEN** it finds neither, so it does not mistake the soil for a wall, a door or a concrete slab, and discards its upward faces like any other slab's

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

### Requirement: Ground display colour

A slab whose material is `ground` SHALL carry the `ground` entry's surface colour, one whose
material is `paving` SHALL carry the `paving` entry's surface colour, one whose material is `grass`
SHALL carry the `grass` entry's surface colour, and one whose material is `soil` SHALL carry the
`soil` entry's surface colour; a concrete slab SHALL keep the existing slab colour.

#### Scenario: Ground slab colour

- **WHEN** a model has a slab with `material: "ground"`
- **THEN** the IFC gives it the ground display colour, distinct from concrete slabs

#### Scenario: Paving slab colour

- **WHEN** a model has a slab with `material: "paving"`
- **THEN** the IFC gives it the paving display colour, distinct from concrete slabs and ground

#### Scenario: Grass slab colour

- **WHEN** a model has a slab with `material: "grass"`
- **THEN** the IFC gives it the grass display colour, distinct from concrete slabs, ground and paving

#### Scenario: Soil slab colour

- **WHEN** a model has a slab with `material: "soil"`
- **THEN** the IFC gives it the soil display colour, distinct from concrete slabs, ground, paving and grass

#### Scenario: Concrete slab unchanged

- **WHEN** a slab omits `material`
- **THEN** its display colour is the existing slab colour, byte-identical to before this change
