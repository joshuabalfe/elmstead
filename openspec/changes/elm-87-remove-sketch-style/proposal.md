# Proposal

## Why

The viewer's `sketch` style (Sketch) drew a hand-drawn pen-and-wash picture with its own shaders,
pass, ground treatment and tests. It is no longer needed, and the Drawing styles cover the
drawn-document look. Keeping it costs maintenance and slow software-GL test time.

## What Changes

- The `sketch` style is removed from the viewer: its `StyleEffect` (`scene/effects/sketch.ts`), its
  pass and shaders (`sketch-pass.ts`, `sketch-shaders.ts`), its entry in the effect registry, and its
  `POST_PROCESSED` / style-list entry.
- `?style=sketch` becomes an unknown style, so it opens the mode's default (`plan` interactively,
  `ifc` in a snapshot) like any other unrecognised value.
- The sketch-only `NO_INK` marker on the sun's ground-shadow decal is removed, since only the sketch
  pass read it.
- **BREAKING** for anyone with a saved `?style=sketch` link: it now opens the default style.
- Tests, docs and the `ifc-viewer` spec are updated to drop the style and its scenarios; the viewer
  spec says five styles.
- Not in this change: the `blueprint` style, the two Drawing styles, or any other look.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ifc-viewer`: the `Sketch style` requirement is removed, and the style lists, counts, grids,
  overlays, sun and covering requirements no longer name `sketch`. The viewer has five styles.

## Impact

- `src/frontend/lib/view-style.ts`, `src/frontend/scene/effects/index.ts`, and the removed
  `src/frontend/scene/effects/sketch*.ts` files.
- `src/frontend/scene/sun.ts` (the `NO_INK` import and marker) and comments in `style.ts`,
  `post.ts`, `engine.ts`, `store.ts`, `types.ts`.
- Tests: `tests/view-style.test.ts`, `tests/style-effects.test.ts`,
  `tests/viewer-styles.test.ts`, `tests/viewer-sun.test.ts`, `tests/viewer-ground.test.ts`.
- Docs: `docs/rendering.md`, `docs/architecture.md`, `docs/modelling.md`,
  `docs/getting-started.md`, and `.agents/skills/inspect-the-rendered-output/SKILL.md`.
- `openspec/specs/ifc-viewer/spec.md` via the delta.
