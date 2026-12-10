# Tasks

## 1. The horizon field's geometry

- [ ] 1.1 Add `HORIZON_REACH_MM = 5_000_000` and `groundHorizonGeometry(surface, reach)`: four
      quads from the ground surface's outer rectangle to that rectangle grown by the reach, at the
      same level, with an exact shared inner edge and normals up. Verify the new cases in
      `tests/ground-shape.test.ts` pass: inner bounds equal the surface's, outer bounds equal the
      surface's plus the reach, the triangle area equals the ring's, and every normal is +y.
- [ ] 1.2 Check the ring leaves the surface's holes alone (the ring is wholly outside the surface
      rectangle) with a test on the sunken fixture's surface, and verify it passes.

## 2. The style draws and fades the horizon

- [ ] 2.1 Add `groundShown(): boolean` to `StyleHost`, implemented in the engine from
      `viewState().ground`. Verify `npm run test:unit` still passes and the style's fake host in
      `tests/style-effects.test.ts` (or a new unit case) supplies it.
- [ ] 2.2 Add the horizon mesh to `createStyle`: add it to the scene once, rebuild its geometry in
      `setModel`, find the current model's terrain material and share it, and set
      `visible = drawsGround(current) && groundShown()` in `apply()`. Verify with a browser check
      that `?ground=0` and `?style=blueprint` show no horizon, and that a model without a terrain
      material shows none.
- [ ] 2.3 Move the terrain fade to the horizon rim: `uGroundFade` becomes the ground margin plus
      the horizon reach, solid until 80% of it, and the old `GROUND_FADE_START` /
      `groundShadowReachMm` solid start goes. Verify a `viewer-ground` picture shows no fade at the
      IFC slab's edge and a fade at the ring's rim.
- [ ] 2.4 Extend both cameras' far planes to 20 km where they are made, and verify a browser test
      draws the horizon in a perspective view (not clipped by the far plane).

## 3. The horizon is observable and tested

- [ ] 3.1 Add `window.__elmsteadHorizon` (level, bounds, visibility) in `src/shared/viewer-hooks.ts`
      and the engine. Verify the hook reports the ring on in `plan`, `ifc` and `sketch`, off with
      `?ground=0` and `?style=blueprint`, and in a snapshot with the ground on.
- [ ] 3.2 Extend `tests/viewer-ground.test.ts`: the ring's inner bounds equal `__elmsteadGround`'s
      outer bounds, it follows the Ground switch and the style, and picture comparisons with
      `?ground=0` are unchanged. Verify the test file passes.

## 4. Documentation

- [ ] 4.1 Update `docs/rendering.md`: the ground section describes the viewer-only horizon field
      (same colour, 5 km, faded rim, not exported, hidden with the Ground switch and `blueprint`),
      and the Sun section no longer says the shadow stops at the ground's outer edge. Verify
      `npm run format:check` and `npx openspec validate --all` pass.

## 5. Integration

- [ ] 5.1 Check the join and the sketch wash in a grazing-angle and a sketch picture in a scratch
      directory; if a hairline shows at the join, apply the design's millimetre tuck. Verify the
      pictures show no seam and note what was looked at for the PR.
- [ ] 5.2 Run `npm run test:changed`, `npm run typecheck`, `npm run format` and
      `npx openspec validate --all`; regenerate any committed rendered outputs the horizon changes.
      Verify all four pass and the diff contains only expected generated changes.

## Workflow follow-up

- Open the pull request as a draft when the change number is taken, with before/after viewer
  pictures on the evidence branch.
- Archive the change once its pull request has merged.
