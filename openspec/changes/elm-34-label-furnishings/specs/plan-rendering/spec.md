# Spec Delta

## ADDED Requirements

### Requirement: Furnishing labels

The plan SHALL draw each furnishing's label (see the furnishings spec) centred on its `at`, inside
its `furnishing` group, whether or not `--ids` is given. The text SHALL stay upright and left to
right on the sheet whatever the furnishing's rotation and the drawing's orientation, and SHALL be
small and legible over outlines and room tints. With `--ids`, the furnishing's id SHALL still be
drawn, below its label so the two do not overwrite one another.

#### Scenario: Label on the plan

- **WHEN** a storey has an unnamed sofa
- **THEN** its `furnishing` group contains the text `Sofa` and the text `2000 × 900 × 850`

#### Scenario: Rotated furnishing

- **WHEN** a sofa has `rotation: 90`
- **THEN** its label is drawn at the same point, upright and unrotated, and its outlines are turned

#### Scenario: Ids flag

- **WHEN** render runs with `--ids` on a storey with a furnishing
- **THEN** the furnishing's label and its red id are both drawn, and the id lies below the label

#### Scenario: Plan-versus-3D comparison

- **WHEN** the plan-versus-3D comparison reads a pixel of a furnishing label
- **THEN** it classifies as neither wall, room nor paper, and the comparison skips it

### Requirement: Furnishing labels stay off the shared renderers

`renderFloor`, `renderWallTops` and `renderPlanAnnotations` SHALL NOT draw furnishing labels, and
the plan's drawing extent SHALL NOT grow to fit them.

#### Scenario: Shared renderers emit no furnishing label

- **WHEN** `renderFloor`, `renderWallTops` or `renderPlanAnnotations` runs on a storey with a furnishing
- **THEN** its SVG contains no furnishing label

#### Scenario: Labels do not move the extent

- **WHEN** a furnishing lies at the edge of the plan
- **THEN** the drawing's extent is the same as it would be without labels
