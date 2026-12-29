# Tasks

## 1. The ground

- [ ] 1.1 Add the optional `cutGround` boolean to `ContextFade` and to the `contextModel` helper, run `npm run schema`, and keep the hole for a fade with `cutGround: true` in `placedGround`; verify with schema and ground unit tests (a hole and infill with it, none without, a non-boolean refused)
- [ ] 1.2 Document `cutGround` in `docs/modelling.md#context-models`, and verify `npm run format:check` passes

## 2. The ink

- [ ] 2.1 Give each distinct fade line an index in the Drawing and Blueprint effects (four at most, the fifth shares the fourth) and make the class `base + 100 * (k + 1)`; verify with a unit test of the indexing
- [ ] 2.2 Carry up to four lines in the composites (uniform arrays) and read each pixel's line from its class; verify in the browser with two references fading along different lines that each outline fades with its own fill, in Wash and Blueprint
- [ ] 2.3 Document the lines in `docs/rendering.md`, replacing the one-line limit, and verify Elmstead's pictures are unchanged
