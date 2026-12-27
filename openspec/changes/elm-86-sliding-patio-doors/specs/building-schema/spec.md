## MODIFIED Requirements

### Requirement: Openings

An opening SHALL be a `door`, a `window` or a `roofWindow` (see _Roof window shape_), discriminated
by `kind`, and MAY name its design by `componentId`. A door or window SHALL name its host wall by
`wallId` and have an `offsetAlongWall`, `width`, `height` and `sillHeight`. A door MAY have a
`swing` of `{ hinge: start|end, side: left|right }`, or `doorway: true` for an opening with no leaf,
component or swing, or `sliding: true` for a leaf that slides in tracks: no swing arc on the plan
and a sliding operation in the IFC (`DOUBLE_DOOR_SLIDING` for a set of leaves, `SLIDING_TO_LEFT` for one). `sliding` SHALL exclude `swing` and `doorway`. A window MAY
have a `reveal` of `{ face: left|right, angle }` and MAY have `externalSill: false` to turn off its
default external sill.

#### Scenario: Unknown opening kind

- **WHEN** an opening has `kind: "skylight"`
- **THEN** schema validation fails

#### Scenario: Window with a reveal

- **WHEN** a window has `reveal: { face: "left", angle: 45 }`
- **THEN** schema validation passes

#### Scenario: Doorway

- **WHEN** a door has `doorway: true`
- **THEN** schema validation passes; the model checks reject a component or swing on it

#### Scenario: Door with a reveal

- **WHEN** a door has a `reveal`
- **THEN** schema validation fails, because doors do not have reveals

#### Scenario: Roof window

- **WHEN** an opening has `kind: "roofWindow"`, a `roofPlaneId`, `offsetAlongEaves` 1200,
  `offsetUpSlope` 600, `width` 780 and `height` 980
- **THEN** schema validation passes

#### Scenario: Roof window on a wall

- **WHEN** a roof window carries a `wallId` or a `sillHeight`
- **THEN** schema validation fails, because the strict object does not define them

#### Scenario: Sliding door

- **WHEN** a door has `sliding: true`
- **THEN** schema validation passes; the plan draws its leaves in tracks without a swing arc and
  the IFC operation is a sliding one (`DOUBLE_DOOR_SLIDING` with more than one leaf)

#### Scenario: Sliding door with a swing

- **WHEN** a door has `sliding: true` and a `swing`
- **THEN** schema validation fails, because a sliding leaf has no handing

#### Scenario: Sliding doorway

- **WHEN** a door has `sliding: true` and `doorway: true`
- **THEN** schema validation fails, because a doorway has no leaf to slide

### Requirement: Components describe designs, not sizes

Door components SHALL have an id, a name, an optional `frame` (`width`) and optional `glazing`:
`columns` and `rows` as positive ratios (at least one each), a `barWidth`, an optional
`solidHeight`, an optional `railWidth` (the width of the leaf's two side stiles and head rail,
and of the default bottom rail when `solidHeight` is omitted; 100 mm without it), and an optional
`rowColumns`: one column-ratio array per row, the same length as `rows`, each entry positive
ratios (at least one). Window components SHALL have an id, a name, an
optional `frame` (`width`) and optional `glazing`: `columns` and `rows` as positive ratios (at
least one each), a `barWidth`, and an optional `rowColumns`: one column-ratio array per row, the
same length as `rows`, each entry positive ratios (at least one). When `rowColumns` is present,
row i SHALL divide by `rowColumns[i]`; when absent, every row SHALL divide by `columns` — on a
sliding door, whose `columns` name its leaves, a row without an entry is a single pane within
each leaf. Sizes SHALL belong to the openings, not the components.

#### Scenario: Glazing with no columns

- **WHEN** a window component's glazing has `columns: []`
- **THEN** schema validation fails

#### Scenario: Door glazing with no rows

- **WHEN** a door component's glazing has `rows: []`
- **THEN** schema validation fails

#### Scenario: Door glazing without a solid height

- **WHEN** a door component's glazing omits `solidHeight` and `railWidth`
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

#### Scenario: Door glazing per-row columns

- **WHEN** a door component's glazing has `rows: [1, 1]`, `columns: [1, 1, 1, 1]` and
  `rowColumns: [[1, 1], [1, 1]]`
- **THEN** schema validation passes; on a sliding door each leaf's glass divides into two
  columns and two rows (four panes per leaf), on a non-sliding door the whole leaf's glass does

#### Scenario: Door rowColumns must match the row count

- **WHEN** a door component's glazing has two `rows` but one `rowColumns` entry
- **THEN** schema validation fails

#### Scenario: Door glazing railWidth

- **WHEN** a door component's glazing has `railWidth: 50`
- **THEN** schema validation passes and the leaf's stiles and head rail are 50 mm wide

#### Scenario: Door glazing without railWidth

- **WHEN** a door component's glazing omits `railWidth`
- **THEN** schema validation passes and the leaf's framework is 100 mm wide, as before

#### Scenario: Default bottom rail follows railWidth

- **WHEN** a door component's glazing has `railWidth: 50` and omits `solidHeight`
- **THEN** the solid lower leaf is 50 mm high, the rail width
