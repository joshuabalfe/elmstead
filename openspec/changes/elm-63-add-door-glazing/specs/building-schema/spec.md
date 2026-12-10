# Spec Delta

## MODIFIED Requirements

### Requirement: Components describe designs, not sizes

Door components SHALL have an id, a name, an optional `frame` (`width`) and optional `glazing`:
`columns` and `rows` as positive ratios (at least one each), a `barWidth`, and an optional
`solidHeight`. Window components SHALL have an id, a name, an optional `frame` (`width`) and
optional `glazing`: `columns` and `rows` as positive ratios (at least one each) and a `barWidth`.
Sizes SHALL belong to the openings, not the components.

#### Scenario: Glazing with no columns

- **WHEN** a window component's glazing has `columns: []`
- **THEN** schema validation fails

#### Scenario: Door glazing with no rows

- **WHEN** a door component's glazing has `rows: []`
- **THEN** schema validation fails

#### Scenario: Door glazing without a solid height

- **WHEN** a door component's glazing omits `solidHeight`
- **THEN** schema validation passes and consumers use the 100 mm bottom rail as the solid height
  below the glass

#### Scenario: Door with a frame and glazing

- **WHEN** a door component has both a `frame` and `glazing`
- **THEN** schema validation passes
