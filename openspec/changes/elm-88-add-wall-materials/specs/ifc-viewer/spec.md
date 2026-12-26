# Spec Delta

## ADDED Requirements

### Requirement: The viewer recognises wall materials

The viewer SHALL recognise a surface of the stone, brick or timber colour as a material of that
kind, not as a wall or a material of no kind. The sun SHALL let a material wall cast and receive
as any wall does.

#### Scenario: A material colour is recognised

- **WHEN** a model with stone and timber walls is loaded
- **THEN** the viewer treats their surfaces as `stone` and `timber` kinds, and their shadows are the same as any wall's

### Requirement: The ifc style draws wall materials as patterns

In the `ifc` style, a material wall SHALL carry a procedural pattern fixed in world space: stone an
irregular rubble of large blocks with wandering joints and varied block tones; brick regular straight
courses; timber vertical pales with vertical grain only, so the boards read upright on every face.
The pattern SHALL stay with the wall as the camera moves. Other styles SHALL NOT draw these patterns.

#### Scenario: Stone reads as rubble

- **WHEN** a stone wall is viewed with `style=ifc`
- **THEN** its faces show irregular coursing with joints that wander, blocks of varied tone, and mortar lines darker than the blocks

#### Scenario: Timber reads as upright boards

- **WHEN** a timber wall is viewed with `style=ifc`
- **THEN** its faces show vertical board gaps and vertical grain, with no horizontal or diagonal component

#### Scenario: The pattern is fixed in the world

- **WHEN** the camera orbits a material wall
- **THEN** the pattern stays on the same points of the wall, not sliding with the view

### Requirement: The Drawing styles fill wall materials

In the Drawing styles a material wall SHALL be filled in its own tint (Wash) or grey step (Shade)
with a matching texture: rubble for stone, courses for brick, vertical pales for timber. A material
wall SHALL count as a cut solid for poché, as a wall does. The timber texture SHALL run upright on
upright faces.

#### Scenario: Wash tints and hatches stone

- **WHEN** a stone wall is viewed with `style=drawing-wash`
- **THEN** its faces carry the stone tint with an irregular rubble texture

#### Scenario: Shade steps and hatches timber

- **WHEN** a timber wall is viewed with `style=drawing-shade`
- **THEN** its faces carry the timber grey step with upright pale lines

#### Scenario: A section cuts a material wall solid

- **WHEN** a section plane opens a material wall in a Drawing style
- **THEN** the cut is drawn in the style's poché ink, as a wall's cut is

### Requirement: A covering on a material wall keeps its host's base

In the Drawing styles a covering's fill SHALL be pushed from the tint of the material its host walls
name, when every wall carrying that covering colour names the same material; otherwise from the
generic wall tint. One material serves every covering of a colour, so hosts that disagree keep the
generic base.

#### Scenario: Hosts sharing a material

- **WHEN** every wall carrying a green covering names `stone`
- **THEN** the covered face's fill is pushed from the stone tint in both Drawing styles

#### Scenario: Hosts that disagree

- **WHEN** one wall carrying a green covering names `stone` and another names no material
- **THEN** the covering's fill is pushed from the generic wall tint, as before

#### Scenario: Unmarked hosts are unchanged

- **WHEN** no wall carrying a covering names a material
- **THEN** the covering's fill is exactly as before

### Requirement: Blueprint steps the materials by lightness

In the `blueprint` style a material wall SHALL be filled in a flat blue step of its own, a colour no
other class's fill uses, told apart by lightness as every class is, with no material pattern.

#### Scenario: Materials are blue steps

- **WHEN** stone, brick and timber walls are viewed with `style=blueprint`
- **THEN** each is a flat blue distinct from every other class's fill, with no pattern
