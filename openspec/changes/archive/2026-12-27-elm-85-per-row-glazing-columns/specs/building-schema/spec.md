## MODIFIED Requirements

### Requirement: Components describe designs, not sizes

Door components SHALL have an id, a name, an optional `frame` (`width`) and optional `glazing`:
`columns` and `rows` as positive ratios (at least one each), a `barWidth`, and an optional
`solidHeight`. Window components SHALL have an id, a name, an optional `frame` (`width`) and
optional `glazing`: `columns` and `rows` as positive ratios (at least one each), a `barWidth`,
and an optional `rowColumns`: one column-ratio array per row, the same length as `rows`, each
entry positive ratios (at least one). When `rowColumns` is present, row i SHALL divide by
`rowColumns[i]`; when absent, every row SHALL divide by `columns`. Sizes SHALL belong to the
openings, not the components.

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

#### Scenario: Per-row columns divide each row by its own ratios

- **WHEN** a window component's glazing has `rows: [1400, 300, 300]`, `columns: [1, 1, 1, 1]`
  and `rowColumns: [[1, 1, 1, 1], [1, 1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 1, 1, 1]]`
- **THEN** schema validation passes, and the window's division gives the bottom row four
  panes and each top row eight, the vertical bars spanning only their own row

#### Scenario: rowColumns must match the row count

- **WHEN** a window component's glazing has three `rows` but two `rowColumns` entries
- **THEN** schema validation fails

#### Scenario: Without rowColumns every row shares columns

- **WHEN** a window component's glazing omits `rowColumns`
- **THEN** schema validation passes and every row divides by `columns`, the division
  identical to the same glazing before `rowColumns` existed
