# Spec Delta

## MODIFIED Requirements

### Requirement: Railing symbols

The plan SHALL draw each railing as a straight line from `start` to `end`, with a tick at each
derived post position when it is free-standing and no ticks when it is wall-mounted, in a railing
colour distinct from the wall, room and paper colours the plan-versus-3D comparison classifies.
Railings SHALL be drawn after walls and openings and before stairs, so stairs remain the last
geometry layer.

#### Scenario: Railing on the plan

- **WHEN** a storey has a free-standing railing
- **THEN** the plan has a `railing` group with the railing's id, drawn as a line with post ticks

#### Scenario: Wall-mounted railing on the plan

- **WHEN** a storey has a wall-mounted railing
- **THEN** the plan has a `railing` group with the railing's id, drawn as a line with no post ticks

#### Scenario: Railing pixels are not comparable

- **WHEN** the plan-versus-3D comparison classifies a pixel of the railing colour
- **THEN** it classifies as neither wall, room nor paper, and the comparison skips it

#### Scenario: Railing layer order

- **WHEN** a storey has a railing and a stair
- **THEN** the railing group is drawn after the walls and before the stair group
