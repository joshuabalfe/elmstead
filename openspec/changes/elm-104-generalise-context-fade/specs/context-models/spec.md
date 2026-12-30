# Spec Delta

## ADDED Requirements

### Requirement: A fading context model may cut the ground

A context entry's `fade` MAY carry `cutGround: true`. The referencing model's ground SHALL then have a hole for that entry, and the
infill for Context off SHALL fill it, exactly as for a context entry with no `fade`. With `cutGround` false or omitted, the
ground SHALL be whole under the entry, as before.

#### Scenario: A fading house with a basement

- **WHEN** a context entry has a `fade` with `cutGround: true` and the model it names has a basement
- **THEN** the referencing model's ground has a hole where that model stands, and the infill covers it while Context is off

#### Scenario: Left out

- **WHEN** a context entry has a `fade` with no `cutGround`
- **THEN** the ground is whole under it, as it was before this field existed

#### Scenario: Not a boolean

- **WHEN** `cutGround` is anything but a boolean
- **THEN** schema validation fails
