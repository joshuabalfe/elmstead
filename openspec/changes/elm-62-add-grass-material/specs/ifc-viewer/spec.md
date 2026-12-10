# Spec Delta

## MODIFIED Requirements

### Requirement: Ground presentation

The viewer SHALL recognise a ground slab's material as ground, a paving slab's as paving, and a
grass slab's as grass, not as a wall or concrete slab, and present each in its own colour in both
plan style and 3D. In plan style each SHALL read as a floor fill like other slabs, and their colours
SHALL NOT disturb the plan-versus-3D comparison.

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
