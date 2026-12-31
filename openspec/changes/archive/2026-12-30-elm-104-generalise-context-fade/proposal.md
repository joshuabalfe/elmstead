# Proposal

## Why

ELM-103 made a context model fade out, and shipped with two limits that only matter once a second, differently placed
fading model exists: the Drawing and Blueprint styles ink every fading model along one shared fade line (the last
material patched wins), so two references with different lines fade their fill correctly but their outlines wrongly; and
a fading model never cuts the ground, so one with a basement or lightwell would have ground drawn over it.

## What Changes

- The Drawing and Blueprint styles carry up to four different fade lines at once, each model's ink fading along its own.
  A fifth distinct line shares the fourth's.
- A fade MAY set `cutGround: true`: the model then cuts the ground as any context model does (its hole does not fade
  with it). Left out, a fading model still leaves the ground whole, as before.
- No model changes: Elmstead's fading models all share one line, so nothing it draws changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `context-models`: a fade may keep the ground cut.
- `ifc-viewer`: the ink of several fading context models follows each model's own line.

## Impact

- `src/shared/schema/schema.ts` (`ContextFade`), `schema/building.schema.json`, `src/backend/model/helpers.ts`,
  `src/shared/geometry/placement.ts` (the ground).
- `src/frontend/scene/effects/{fade,measured,measured-pass,blueprint,blueprint-pass}.ts`.
- `docs/modelling.md`, `docs/rendering.md`.
