# Spec Delta

## MODIFIED Requirements

### Requirement: Ground presentation

The viewer SHALL recognise a ground slab's material as ground, a paving slab's as paving, a grass
slab's as grass, and a soil slab's as soil, not as a wall or concrete slab, and present each in its
own colour in both plan style and 3D. In plan style each SHALL read as a floor fill like other
slabs, and their colours SHALL NOT disturb the plan-versus-3D comparison.

#### Scenario: Ground in 3D

- **WHEN** the viewer shows a ground slab in 3D or `?style=ifc`
- **THEN** its top face appears in the ground colour

#### Scenario: Ground in plan style

- **WHEN** the viewer shows a ground slab in plan style
- **THEN** the ground reads as a floor fill and the plan-versus-3D comparison is unchanged

#### Scenario: Paving in 3D

- **WHEN** the viewer shows a paving slab in 3D or `?style=ifc`
- **THEN** its top face appears in the paving colour

#### Scenario: Paving in plan style

- **WHEN** the viewer shows a paving slab in plan style
- **THEN** the paving reads as a floor fill in the plan's paving colour, and the plan-versus-3D comparison is unchanged

#### Scenario: Grass in 3D

- **WHEN** the viewer shows a grass slab in 3D or `?style=ifc`
- **THEN** its top face appears in the grass colour

#### Scenario: Grass in plan style

- **WHEN** the viewer shows a grass slab in plan style
- **THEN** the grass reads as a floor fill in the plan's grass colour, and the plan-versus-3D comparison is unchanged

#### Scenario: Soil in 3D

- **WHEN** the viewer shows a soil slab in 3D or `?style=ifc`
- **THEN** its top face appears in the soil colour

#### Scenario: Soil in plan style

- **WHEN** the viewer shows a soil slab in plan style
- **THEN** the soil reads as a floor fill in the plan's soil colour, and the plan-versus-3D comparison is unchanged

### Requirement: Shadow casters and receivers

With the sun on, glazing SHALL NOT cast a shadow, the Diff ghost SHALL NOT cast, and geometry of a
shown storey cut by the section plane SHALL NOT cast. A storey hidden by the storey selector or the
Roof notch SHALL remain invisible but SHALL still cast its full silhouette, as if it were shown, so
sunlight does not enter a shown floor through the ceiling or roof above it. Labels, constraint
marks, measurements and outlines SHALL neither cast nor receive. The external ground — the terrain
and any ground, grass or soil slab — SHALL receive shadows and SHALL NOT cast them. Transparency
SHALL NOT change which elements cast: a faded element casts its full silhouette.

#### Scenario: Glazing

- **WHEN** the building has glazing and the sun is on
- **THEN** sunlight passes through the glazing and the glazing casts no shadow

#### Scenario: Glazing in a hidden storey

- **WHEN** a hidden storey's glazing lies between the sun and a shown floor
- **THEN** sunlight passes through it, as through glazing in a shown storey

#### Scenario: Section plane

- **WHEN** a storey is shown alone and its resting section plane cuts a downpipe that runs through
  the floor above
- **THEN** the cut-away part of the downpipe casts no shadow

#### Scenario: Diff ghost

- **WHEN** Diff is on and a removed element is drawn as a ghost
- **THEN** the ghost casts no shadow

#### Scenario: Hidden storey

- **WHEN** a storey is hidden by the storey selector or the Roof notch
- **THEN** it is not drawn, but its full silhouette still casts a shadow, so the floor below is shaded
  as if it were there

#### Scenario: Stray instance copies

- **WHEN** a hidden unit's items carry duplicate instance copies placed outside the elements
- **THEN** only the elements themselves cast, with no detached bars on the ground from the copies

#### Scenario: Structural members in a hidden storey

- **WHEN** a hidden unit contains roof truss members, whose geometry the fragments hand over as a
  displaced instance copy
- **THEN** the shadow is the silhouette of the walls, slab and roof that enclose them, with no
  detached bars on the ground from the members

#### Scenario: Overlays

- **WHEN** labels, constraint marks or measurements are shown with the sun on
- **THEN** they are drawn as before and neither cast nor receive a shadow

#### Scenario: External ground surfaces

- **WHEN** the sun is on and a model has a grass or soil slab
- **THEN** sunlight falls on it and it casts no shadow of its own

#### Scenario: Transparency

- **WHEN** Transparency is on with the sun
- **THEN** the shadow is the faded elements' full silhouette
