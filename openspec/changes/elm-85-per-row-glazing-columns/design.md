# Design

## Context

See proposal.md — Why. Today `GlazingSchema` (src/shared/schema/schema.ts) is `columns` and
`rows` as positive ratios plus `barWidth`; `spans` (src/shared/geometry/window.ts) shares
`length − (n−1)·bar` by the ratios, and `windowDivision` lays frame, panes and bars from one
column set and one row set. Every geometry consumer goes through that one helper: the IFC
writer, the round-trip volume check, the plan renderer and the dormer cheek windows; the
viewer draws the IFC, so it needs no change of its own. `src/backend/checks/components.ts`
(`glassIssues`) counts `columns.length` for the glass-across check.

The dining picture window (elm-83, 22 Dec 2026) is sill 700, head 2900, 2200 of glass, frame
60, bars 40, rows [1640, 400]: four 640 × 1640 panes below a 400 mm transom row of four
640 × 400 panes. The owner wants that top row in square panes: ~200 mm at first, then 300 mm
(22 Dec 2026), which moves the transom bar down.

## Goals / Non-Goals

**Goals:**

- A row can carry its own column ratios, so a leaded transom of small panes can sit over
  big plate panes in one window — the owner's 300 mm squares in the dining top section.
- Nothing else moves: without `rowColumns`, every existing division, IFC volume, plan
  pixel and test stays exactly as it is.
- The dining top section becomes 640 mm deep (300 + 40 + 300) with its first bar 640 mm below
  the glass head; sill 700, head 2900 and the four-column bottom row unchanged.

**Non-Goals:**

- Door glazing per-row columns (no need yet; keep the schema small).
- Per-row bar widths, curved or leaded-came geometry, any change to the slider, the lantern
  or any other opening.
- Viewer code: it renders the IFC the writer produces from the same helper.

## Decisions

- **Shape:** `GlazingSchema` gains `rowColumns: z.array(ratios).optional()`, refined to
  `rowColumns.length === rows.length` when present. Each entry is a full column-ratio array
  for that row (bottom to top, like `rows`). Absent → `columns` for every row. A refine, not
  a new element type: the grid stays one glazing design on one component.
- **Division:** for row j, `cols_j = spans(inner.w, rowColumns?.[j] ?? columns, b)` and
  `levels = spans(inner.h, rows, b)` as today. When every row's column spans are the same
  (always so without `rowColumns`, and so with a uniform `rowColumns`), the legacy path runs
  unchanged: full-height verticals, boundary bars per column — rect-for-rect as today. When
  rows differ: vertical bars run between row j's own columns over row j's height only, and
  the horizontal band above row j is segmented by row j's columns (the lower row), each
  segment but the last widened by `b` to cover the crossing squares the lower row's
  verticals no longer run through. The pieces still tile the inner rect exactly.
- **Check:** `glassIssues`' across count is the widest `rowColumns` entry when present, else
  `columns.length`: with `rowColumns` every row divides by its own entry, so counting
  `columns` too would invent bars and false-positive on narrower rows (review, 22 Dec 2026).
- **IFC label:** `windowPartitioning` keeps the enum names and the `NxM grid` label when every
  row's pane count agrees (always so without `rowColumns`); otherwise `USERDEFINED` with the
  rows' counts bottom to top — "4/8/8 panes per row" for the dining transom (review).
- **Dining numbers:** inner 2680 × 2080. Rows [1400, 300, 300] share 2000 of pane space
  (2080 − 2 × 40): bottom 1400, then 300 + 40 + 300 = a 640 mm top section, so the first bar's
  top edge sits at glass head − 640 (the owner's "the horizontal bar will need to move down").
  Eight equal columns per top row: (2680 − 7 × 40) / 8 = 2400 / 8 = exactly 300 → 16 panes of
  300 × 300, whole mm throughout. Bottom row keeps [1,1,1,1]: four 640 × 1400 panes. `spans`
  yields fractional widths as it already does for unequal ratios; the writer and plan consume
  them unchanged (a unit case pins a twelve-column row's fractions).
- **First use lives here:** the dining component edit needs the new schema, so it lands in
  elm-85 (stacked on elm-84) rather than rewriting elm-83's history; elm-83's tasks record
  the pointer. The lantern and slider components are untouched.

## Risks / Trade-offs

- [Existing output drifts] → the legacy path is unchanged by construction; a unit test pins
  a division with `rowColumns` of equal columns against the same window without the field,
  rect-for-rect, and the whole suite plus both revisions' builds and plan-vs-3d tests run.
- [Bars overlap or leave gaps with per-row columns] → verticals span their row only and
  boundary bars segment by the lower row, so the pieces still tile the inner rect exactly;
  the round-trip volume check (pane area × 50 + frame/bar area × 70) pins it on build.
- [A row's bars eat its glass] → the widened across check plus a unit case with a
  many-column row on a narrow window.
- [Schema drift] → `npm run schema` regenerates; `format:check` and the schema tests run.
- [16 small panes read busy at plan scale] → looked at in the plan PNG and both viewer
  styles before sign-off; the owner chose the pattern seeing the numbers.

## Open Questions

- None. The owner approved the shape on 22 Dec 2026 ("Continue" after the summary: optional
  `rowColumns`), then set the panes at 300 × 300 with the bar moved down (later that day),
  which the eight-column split meets exactly.
