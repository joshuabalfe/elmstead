# Spec Delta

## ADDED Requirements

### Requirement: Context fade

A context entry MAY carry a `fade` of two plan points, `from` and `to`, in mm in the referencing model's plan. They
SHALL differ. A context model with a `fade` is drawn at full context opacity at and before `from`, and its opacity
SHALL fall smoothly to nothing at `to`, measured along the line from `from` to `to`; nothing is drawn beyond `to`.
An entry that omits `fade` SHALL be unchanged.

#### Scenario: A fade

- **WHEN** a context entry has `fade: { from: { x: 0, y: 38125 }, to: { x: 0, y: 45550 } }`
- **THEN** schema validation passes, and the model it refers to is drawn at full context opacity at
  y = 38125, at half of it at y = 41837.5 and not at all at y = 45550

#### Scenario: No fade

- **WHEN** a context entry omits `fade`
- **THEN** its JSON, IFC and drawing are the same as before the field existed

#### Scenario: A fade with no direction

- **WHEN** a context entry's `fade` has `from` equal to `to`
- **THEN** validation reports an ERROR against that entry's id saying the fade has no length

#### Scenario: Unknown field

- **WHEN** a `fade` has a field the schema does not define
- **THEN** schema validation fails

### Requirement: A fading context model leaves the ground whole

The referencing model's ground SHALL have no hole for a context entry with a `fade`, and its extent SHALL still
be covered by the ground. The ground infill for Context off SHALL have nothing to fill for that entry.

#### Scenario: Fading house

- **WHEN** a context entry with a `fade` stands on the ground
- **THEN** the referencing model's ground is whole under it, so no hole is left where the house has faded out

#### Scenario: Other context

- **WHEN** a model has both a fading and a non-fading context entry
- **THEN** only the non-fading one's footprint is cut out of the ground
