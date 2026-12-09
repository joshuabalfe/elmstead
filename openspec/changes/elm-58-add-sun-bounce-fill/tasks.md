# Tasks

## 1. The bounce fill

- [x] 1.1 Add a `HemisphereLight` (neutral sky `0xd8e3f0`, warm ground `0x9a8b75`, intensity `1.2`)
      to the sun rig, shown in `activate()` and hidden in `deactivate()`, and disposed with the rig.
      Verify with `npm run typecheck` and that the sun-off picture matches the no-sun picture.
- [x] 1.2 Report the fill's intensity in `window.__elmsteadSun()` (`bounce`), 0 while the sun is off.
      Verify a browser test reads it on and off.

## 2. Tests and documentation

- [x] 2.1 Add a browser test: with one storey shown and the sun on, the hidden-floor cutaway's
      interior mean brightness is above 65 (it measured 53 without the fill and 78 with it at the
      test viewport).
- [x] 2.2 Extend the sun tests to assert the fill is on in every style and off with the sun, and run
      `browser-sun` to confirm the ground-colour, effect-style and determinism tests still pass.
- [x] 2.3 Update `docs/rendering.md`'s Sun section to describe the fill, and verify the documented
      switches and query parameters still match the toolbar.

## 3. Integration checks

- [x] 3.1 Run `npm run test:changed`, `npm run typecheck`, `npm run format`, and
      `npx openspec validate --all`; confirm all pass.

## 4. Review evidence

- [x] 4.1 Take before/after screenshots of the one-storey cutaway with the sun on (before: ELM-56
      without the fill; after: this change) and check the interior lifts without washing out the
      exterior.

## Workflow follow-up

- Archive the change and sync its delta into `openspec/specs/ifc-viewer/spec.md` once merged.
