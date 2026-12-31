# Spec Delta

## ADDED Requirements

### Requirement: Street names on the plan

A plan sheet SHALL draw a street's name along its carriageway centreline when the carriageway comes within 2000 mm of the model-wide plan extent, on every storey, centred at the middle of the run's length and aligned with the segment at that point. The text SHALL read left to right (bottom to top when near vertical) on a north-up and on a project-oriented sheet, after context and beneath walls, in bold type in a group with class `street-name` and the street's `data-id`.

#### Scenario: Adjacent street on every storey

- **WHEN** a street's carriageway comes within 2000 mm of the model-wide plan extent and the model has ground and upper storeys
- **THEN** every storey plan draws the street's `street-name` group

#### Scenario: Far street absent

- **WHEN** a street's carriageway lies more than 2000 mm from the model-wide plan extent
- **THEN** the plan draws no group for that street

#### Scenario: On the carriageway centreline

- **WHEN** a plan draws a street's name
- **THEN** its text box lies inside the carriageway and is centred on the carriageway's centreline

#### Scenario: Bent street follows its segment

- **WHEN** a street's run bends and the middle of its length lies on the second segment
- **THEN** its name is centred at that middle and rotated along that segment

#### Scenario: Upright on a north-up sheet

- **WHEN** a plan is drawn true north up with a street running either way along its axis
- **THEN** the name reads left to right, or bottom to top when the street is near vertical

#### Scenario: Project orientation

- **WHEN** a plan is drawn in project orientation
- **THEN** the name is still oriented along the street and reads left to right or bottom to top on that sheet

#### Scenario: Queryable group

- **WHEN** the plan SVG is queried for `[data-id="street-picton-road"]`
- **THEN** it returns the group with class `street-name` drawing that street's name

### Requirement: Street names grow the plan sheet

When a street name is drawn, the plan sheet SHALL grow to include its text rectangle. The drawing's overall dimensions and scale SHALL remain the building's, and a street that is not drawn SHALL NOT change the sheet.

#### Scenario: Sheet holds the name

- **WHEN** a plan draws a street's name beyond the building's extent
- **THEN** the whole text rectangle lies inside the sheet

#### Scenario: Overall dimensions stay the building's

- **WHEN** a plan draws a street's name beyond the building's extent
- **THEN** the overall dimensions and scale are the same as without the street

#### Scenario: Far street changes nothing

- **WHEN** a model has only streets whose carriageways lie beyond 2000 mm of the extent
- **THEN** its plan SVG is identical to the same model with no streets

### Requirement: Street names stay off the shared plan overlays

The shared plan overlays — the floor, the wall tops and the annotations — SHALL NOT draw street names. The viewer SHALL draw street names on the ground instead, so the plan-style overlay does not duplicate them.

#### Scenario: Shared overlays emit no street name

- **WHEN** the floor, wall-top or annotation overlay runs on a model with streets
- **THEN** its output contains no `street-name` group

#### Scenario: Plan-style viewer draws no flat street name

- **WHEN** the viewer is in plan style on a model with streets
- **THEN** the street name appears once, on the ground, not in the plan-style overlay
