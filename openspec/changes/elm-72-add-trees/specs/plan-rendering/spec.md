# Spec Delta

## ADDED Requirements

### Requirement: Trees on the plan

The plan SHALL draw each tree of the storey as two circles centred on its `at`: a filled circle of
`trunkDiameter` for the trunk and, around it, a dashed outline of `canopyDiameter` with no fill for
the canopy. The canopy SHALL always be dashed, because it is overhead and never cut by the plan's
cut plane. Trees SHALL be drawn after furnishings, so a canopy outline shows over what it covers.

#### Scenario: Tree in a garden

- **WHEN** a storey with no walls has a tree
- **THEN** the plan shows a filled trunk circle inside a dashed canopy circle at the tree's position

#### Scenario: Canopy over a wall

- **WHEN** a canopy overlaps a wall on the same storey
- **THEN** the dashed outline is drawn over the wall and the wall is not hidden

#### Scenario: Trunk and canopy are separate shapes

- **WHEN** a tree is drawn
- **THEN** the canopy has no fill, so rooms and slabs under it stay visible

### Requirement: Tree plan groups and extent

Each tree SHALL be one SVG group with class `tree` and a `data-id` equal to its id, holding its two
circles. The plan sheet SHALL widen to hold an outlying canopy, as it does for furnishings and
drainage; the viewer's plan overlay SHALL keep the extent it had without trees.

#### Scenario: Group identity

- **WHEN** a tree has id `tree-oak`
- **THEN** the plan has one group with class `tree` and `data-id` `tree-oak`

#### Scenario: Canopy beyond the walls and slabs

- **WHEN** a canopy reaches 2 m beyond the outermost wall, slab and room
- **THEN** the sheet's extent includes the whole canopy

#### Scenario: Viewer overlay

- **WHEN** the same canopy is drawn in the viewer's floor overlay
- **THEN** the overlay's extent is unchanged by the tree

#### Scenario: No trees

- **WHEN** a storey has no trees
- **THEN** its plan is byte-identical to the plan drawn before this change

### Requirement: Tree plan colour

The plan SHALL draw a tree in a green plan colour that is clear of the wall, room and paper
colours, so the plan-versus-3D comparison does not count a tree as wall or room.

#### Scenario: Comparison ignores trees

- **WHEN** the plan-versus-3D comparison runs on a storey with a tree
- **THEN** the tree's pixels are not counted as wall, room or paper
