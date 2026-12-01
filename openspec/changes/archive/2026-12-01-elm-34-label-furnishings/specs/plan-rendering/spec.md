# Spec Delta

## ADDED Requirements

### Requirement: Furnishing labels

The plan SHALL draw each furnishing's label (see the furnishings spec) centred on its `at`, inside
its `furnishing` group, whether or not `--ids` is given. The text SHALL stay upright and left to
right on the sheet whatever the furnishing's rotation and the drawing's orientation. With `--ids`,
the furnishing's id SHALL still be drawn, below its label so the two do not overwrite one another.

#### Scenario: Label on the plan

- **WHEN** a storey has an unnamed sofa
- **THEN** its `furnishing` group contains the text `Sofa` and the text `2000 × 900 × 850`

#### Scenario: Rotated furnishing

- **WHEN** a sofa has `rotation: 90`
- **THEN** its label is drawn at the same point, upright and unrotated, and its outlines are turned

#### Scenario: Ids flag

- **WHEN** render runs with `--ids` on a storey with a furnishing
- **THEN** the furnishing's label and its red id are both drawn, and the id lies below the label

#### Scenario: Unfurnished storey

- **WHEN** a storey has no furnishings
- **THEN** its plan has no furnishing label

### Requirement: Furnishing labels do not disturb the plan-versus-3D comparison

A furnishing label's text SHALL be drawn in a colour that the plan-versus-3D comparison classifies as
neither wall, room nor paper, with no halo, outline or backing of a colour it does classify, so that
the label's pixels are skipped and the pixels around it are unchanged.

#### Scenario: Label colour is ignored

- **WHEN** the colour of a furnishing label's text is checked against the comparison's classifier
- **THEN** it is ignored, as the furnishing outline colours are

#### Scenario: No backing

- **WHEN** a furnishing label is drawn over a room tint
- **THEN** the pixels around its text keep the room tint

### Requirement: Furnishing labels stay off the shared renderers

`renderFloor`, `renderWallTops` and `renderPlanAnnotations` SHALL NOT draw furnishing labels. The
plan's drawing extent SHALL stay the bounds of the walls, slabs, rooms, stairs, railings and
furnishing footprints, and SHALL NOT grow to fit a label.

#### Scenario: Shared renderers emit no furnishing label

- **WHEN** `renderFloor`, `renderWallTops` or `renderPlanAnnotations` runs on a storey with a furnishing
- **THEN** its SVG contains no furnishing label

#### Scenario: Label wider than its furnishing

- **WHEN** a chair lies at the edge of the plan and its label is wider than the chair
- **THEN** the drawing's extent is the bounds of the plan's walls, slabs, rooms, stairs, railings and furnishing footprints, with nothing added for the label
