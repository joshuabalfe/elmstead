# Spec Delta

## ADDED Requirements

### Requirement: Furnishing label text

A furnishing SHALL have a label of two lines. The first line SHALL be its `name` when it has one that is not empty,
otherwise its kind with hyphens as spaces and the first letter capitalised (`File cabinet`). The
second line SHALL be its overall width, depth and height in whole millimetres, as the schema
stores them, joined by `×`, in that order, after any size overrides. The label SHALL NOT depend on the
furnishing's position or rotation, and the plan and the viewer SHALL show the same text.

#### Scenario: Unnamed furnishing with default size

- **WHEN** a sofa has no `name` and no size overrides
- **THEN** its label is `Sofa` and `2000 × 900 × 850`

#### Scenario: Named furnishing

- **WHEN** a table has the name `Dining table`
- **THEN** the first line of its label is `Dining table` and the second is its overall size

#### Scenario: Empty name

- **WHEN** a chair has `name: ""`
- **THEN** the first line of its label is `Chair`, the same as if it had no `name`

#### Scenario: Overridden size

- **WHEN** a bed gives `width: 900` and omits the other sizes
- **THEN** the second line of its label is `900 × 2000 × 900`

#### Scenario: Hyphenated kind

- **WHEN** a file cabinet has no `name`
- **THEN** the first line of its label is `File cabinet`

#### Scenario: Rotation does not change the label

- **WHEN** a table with `rotation: 90` is labelled
- **THEN** its width, depth and height are still its unrotated width, depth and height
