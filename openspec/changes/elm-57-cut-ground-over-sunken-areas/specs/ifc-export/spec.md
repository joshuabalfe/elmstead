# Spec Delta

## MODIFIED Requirements

### Requirement: Ground has a hole for the building

The ground SHALL have a hole wherever a storey's walls, rooms or non-ground slabs stand, so it does
not cover a storey below the ground level. It SHALL also have a hole over a slab whose top is below
the ground level, whatever its material, so a sunken area is not covered. A courtyard open to the
sky at the ground level SHALL be ground, and a slab with `material: "ground"` whose top is at or
above the ground level SHALL NOT make a hole.

#### Scenario: Hole for the building

- **WHEN** the model has a basement below the ground level
- **THEN** the `TERRAIN` element has a hole where the building stands, so it does not cover the basement

#### Scenario: Courtyard

- **WHEN** the building's footprint surrounds a courtyard open to the sky at the ground level
- **THEN** the courtyard is covered by the `TERRAIN` element

#### Scenario: Sunken courtyard

- **WHEN** a courtyard open to the sky has a floor slab whose top is below the ground level
- **THEN** the `TERRAIN` element has a hole over the courtyard, so the sunken courtyard is visible

#### Scenario: Ground slab left out of the footprint

- **WHEN** a storey has a slab with `material: "ground"` whose top is at or above the ground level
- **THEN** that slab does not make a hole in the `TERRAIN` element

#### Scenario: Sunken slab

- **WHEN** a storey has a slab whose top is below the ground level, whatever its material
- **THEN** the `TERRAIN` element has a hole over that slab, so the sunken area is visible
