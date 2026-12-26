# Spec Delta

## ADDED Requirements

### Requirement: Wall material hatching

The plan SHALL fill a material wall's poché with a pattern of its own over the charcoal base:
a cross-hatch for `stone`, diagonal courses for `brick`, vertical lines for `timber`. The patterns
SHALL be defined once in the SVG and referenced by the wall pieces. A wall without a material SHALL
keep the plain charcoal fill.

#### Scenario: A stone wall is hatched

- **WHEN** a storey with a stone wall is rendered
- **THEN** the wall's pieces reference the stone pattern, whose base is the plan's wall colour

#### Scenario: An unmarked wall is plain

- **WHEN** a wall has no material
- **THEN** its pieces are filled with the plain wall colour, as before

#### Scenario: Hatch lines do not break the plan-versus-3D comparison

- **WHEN** a plan with hatched walls is compared against the 3D top view
- **THEN** the hatch stroke pixels classify as neither wall, room nor paper and are skipped, and the charcoal base still classifies as wall

### Requirement: Wall tops stay flat

The wall-top overlay the viewer composites SHALL fill a material wall with the plain wall colour,
never a pattern reference: the overlay is drawn as flat geometry, which cannot carry an SVG pattern.

#### Scenario: A hatched wall's tops are flat

- **WHEN** the wall-top overlay of a storey with a stone wall is built
- **THEN** the wall's polygons are filled with the plain wall colour and the viewer raises no colour warning
