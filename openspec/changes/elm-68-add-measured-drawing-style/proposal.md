# Proposal

## Why

The viewer's styles bracket the architectural range but leave a gap in the middle. `blueprint` is a
print: blue paper, white line-work, no material colour. `sketch` is a loose pen-and-wash: wobbling
ink, hatching, ruined edges. Neither gives the drawing most architects actually present with — a
ruled, hand-coloured measured drawing on cream paper, where line carries the form and pale tints
separate the materials.

A measured-drawing style fills that gap. It is more handmade than `blueprint` or the IFC's own
colours, and less sketchy than `sketch`, so a model can be shown as a finished architectural drawing
rather than a print or a study.

## What Changes

- Add a fifth viewer style, `measured`, labelled **Measured** in the Style selector and chosen with
  `?style=measured`.
- Draw it as a measured drawing: cream paper, ruled line-work from the geometry in three weights
  (heavy silhouette, medium class change, fine crease and texture), a pen whose pressure and ink
  vary slowly and which runs a little past the corner where a line ends, and pale hand-colourist
  tints per element class instead of the IFC's colours.
- Texture only where the drawing office would show it: roof tile courses, and paving joints. No
  invented brick coursing on walls.
- Draw the IFC ground, tinted neutral pale stone, and no drafting grid.
- Keep the existing style machinery's behaviour: flat tints follow materials created later, the
  line-work is cut by the storey sweep, Transparency draws dashed hidden lines, the opt-in sun
  lights the tints and still composites its shadow, overlays stay crisp, and the picture is
  deterministic.
- Update the style list, selector, `?style=` handling, docs and the tests that enumerate styles.

Not in this change: printed dimension strings, a title block, or any new overlay.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ifc-viewer`: the style list grows from four to five; a new requirement defines the `measured`
  style's picture; the selector and `?style=` scenarios name it; the grid and ground requirements
  state that `measured` draws the ground and no grid.

## Impact

- `src/frontend/lib/view-style.ts` — the style id, label, description and post-processed set.
- `src/frontend/scene/effects/` — new `measured.ts`, `measured-pass.ts` and `measured-palette.ts`,
  registered in `index.ts`.
- `docs/rendering.md`, `docs/getting-started.md` — the style table and the effect's description.
- `tests/view-style.test.ts`, `tests/style-effects.test.ts`, `tests/viewer-styles.test.ts` — the
  counts and lists that name every style; the new style's paper, grid and line-work.
- No schema, model, IFC or plan-drawing change. No dependency change.
