# Spec Delta

## ADDED Requirements

### Requirement: Dormers show on their storey plan

A storey plan SHALL draw each dormer as an indication of where it is: the opening it cuts in the
host roof, its front wall, and the window in that wall. The drawing SHALL use the plan's usual wall,
window, glass and slab styles, and one SVG group per dormer whose `data-id` is the dormer's id. The
dormer SHALL NOT add to the plan's extent. The viewer's plan floor layer SHALL draw the same
indication on a storey whose roof, and so whose dormers, is hidden.

#### Scenario: Attic with a dormer

- **WHEN** the attic storey has a dormer whose front wall stands inside the storey's walls
- **THEN** the attic plan SVG has a `dormer` group with the dormer's id, a `dormer-opening` outline,
  a `dormer-wall` front wall and a `window` group with the id `<dormer>#window`

#### Scenario: Ids on

- **WHEN** a plan with a dormered storey is rendered with `--ids`
- **THEN** the dormer's id is drawn at its opening

#### Scenario: Extent unchanged

- **WHEN** a dormer is added to a storey
- **THEN** the plan's drawing extent and overall dimensions are the same as without it

#### Scenario: Viewer floor layer

- **WHEN** the viewer draws a dormered storey on its notch, with its roof hidden
- **THEN** its plan floor layer draws the dormer's opening, front wall and window, unlike its wall
  tops and annotations, which are unchanged
