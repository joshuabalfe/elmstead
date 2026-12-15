# Spec Delta

## MODIFIED Requirements

### Requirement: Ground floor fill

The plan SHALL draw a slab whose material is `ground` with a ground-coloured fill, a slab whose
material is `paving` with a paving-coloured fill, a slab whose material is `grass` with a
grass-coloured fill, and a slab whose material is `soil` with a soil-coloured fill, in the floor
layer beneath room fills, in both the plan and the viewer's floor overlay. Each colour SHALL be
distinct from room fills and from the wall, room and paper colours the plan-versus-3D comparison
classifies. A concrete slab SHALL keep its existing presentation.

#### Scenario: Ground slab fill

- **WHEN** a storey has a slab with `material: "ground"`
- **THEN** the plan fills its outline with the ground colour, distinct from room fills

#### Scenario: Paving slab fill

- **WHEN** a storey has a slab with `material: "paving"`
- **THEN** the plan fills its outline with the paving colour, distinct from room fills, the ground colour and the concrete slab fill

#### Scenario: Grass slab fill

- **WHEN** a storey has a slab with `material: "grass"`
- **THEN** the plan fills its outline with the grass colour, distinct from room fills, the ground colour, the paving colour and the concrete slab fill

#### Scenario: Soil slab fill

- **WHEN** a storey has a slab with `material: "soil"`
- **THEN** the plan fills its outline with the soil colour, distinct from room fills, the ground colour, the paving colour, the grass colour and the concrete slab fill

#### Scenario: Viewer floor overlay

- **WHEN** the viewer composites its plan-style floor for a storey with a ground, paving, grass or soil slab
- **THEN** the slab reads in its own external colour, not the room-fill colour

#### Scenario: Ground pixels are not comparable

- **WHEN** the plan-versus-3D comparison classifies a pixel of a ground fill
- **THEN** it classifies as neither wall, room nor paper, and the comparison skips it

#### Scenario: Paving pixels are not comparable

- **WHEN** the plan-versus-3D comparison classifies a pixel of a paving fill
- **THEN** it classifies as neither wall, room nor paper, and the comparison skips it

#### Scenario: Grass pixels are not comparable

- **WHEN** the plan-versus-3D comparison classifies a pixel of a grass fill
- **THEN** it classifies as neither wall, room nor paper, and the comparison skips it

#### Scenario: Soil pixels are not comparable

- **WHEN** the plan-versus-3D comparison classifies a pixel of a soil fill
- **THEN** it classifies as neither wall, room nor paper, and the comparison skips it
