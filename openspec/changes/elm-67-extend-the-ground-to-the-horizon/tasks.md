# Tasks

## 1. The horizon field's geometry

- [x] 1.1 Add `HORIZON_REACH_MM = 5_000_000` and `groundHorizonGeometry(surface, reach)`: four
      quads from the ground surface's outer rectangle to that rectangle grown by the reach, at the
      same level, with an exact shared inner edge and normals up. Verify the new cases in
      `tests/ground-shape.test.ts` pass: inner bounds equal the surface's, outer bounds equal the
      surface's plus the reach, the triangle area equals the ring's, and every normal is +y.
- [x] 1.2 Check the ring leaves the surface's holes alone (the ring is wholly outside the surface
      rectangle) with a test on the sunken fixture's surface, and verify it passes.

## 2. The style draws and fades the horizon

- [x] 2.1 Widen `StyleHost` with `viewState(): { ground: boolean; xray: boolean }` and
      `currentModel(): FragmentsModel | null` (the scene context already supplies both), and give
      `tests/style-effects.test.ts`'s fake host a view state and a null model. Verify
      `npm run test:unit` still passes.
- [x] 2.2 Add the horizon mesh to `createStyle`: add it to the scene once (hidden until it has a
      material), rebuild its geometry in `setModel`, cache the current model's terrain material on
      the first `apply()` after `setModel`, and set
      `visible = drawsGround(current) && viewState().ground` with a terrain material in `apply()`.
      Verify with a browser check that `?ground=0` and `?style=blueprint` show no horizon, and that
      a model without a terrain material shows none.
- [x] 2.3 Give the terrain patch a shared `uTerrainAlpha` instead of relying on the material's
      opacity: `diffuseColor.a = uTerrainAlpha · fade`, with `uTerrainAlpha` the terrain's base
      alpha, times `FADE` under Transparency, read in `apply()`. Verify a `?xray=1` picture fades
      the slab and the ring by the same amount, with no join between them.
- [x] 2.4 Move the terrain fade to the horizon rim: `uGroundFade` becomes the ground margin plus
      the horizon reach, solid until 80% of it, and the old `GROUND_FADE_START` /
      `groundShadowReachMm` solid start goes. Verify a `viewer-ground` picture shows no fade at the
      IFC slab's edge and a fade at the ring's rim.
- [x] 2.5 Extend both cameras' far planes to 20 km where they are made, and verify a browser test
      finds the horizon drawn in a perspective view with the reported far planes beyond its reach
      (so it is not clipped).

## 3. The horizon is observable and tested

- [x] 3.1 Add `window.__elmsteadHorizon` (level, bounds, visibility, both camera far planes) in
      `src/shared/viewer-hooks.ts` and the engine. Verify the hook reports the ring on in `plan`,
      `ifc` and `sketch`, off with `?ground=0` and `?style=blueprint`, in a snapshot with the ground
      on, and its far planes beyond the ring's bounds.
- [x] 3.2 Extend `tests/viewer-ground.test.ts`: the ring's inner bounds equal `__elmsteadGround`'s
      outer bounds, it follows the Ground switch and the style, and picture comparisons with
      `?ground=0` are unchanged. Verify the test file passes.

## 4. Documentation

- [x] 4.1 Update `docs/rendering.md` (the ground section describes the viewer-only horizon field:
      same colour and transparency, 5 km, faded rim, not exported, hidden with the Ground switch
      and `blueprint`; the Sun section no longer says the shadow stops at the ground's outer edge;
      the plan page and sketch paper below the horizon become ground) and `docs/ifc.md`'s "This
      repo" row (the fade is at the horizon rim, not the slab's edge, and the field is viewer-only).
      Verify `npm run format:check` and `npx openspec validate --all` pass.

## 5. Integration

- [x] 5.1 Check the join and the sketch wash in a grazing-angle and a sketch picture in a scratch
      directory, and the plan style's page and a top view with the field on, so the backdrop it
      replaces is seen; if a hairline shows at the join, apply the design's millimetre tuck. Verify
      the pictures show no seam and note what was looked at for the PR.
- [x] 5.2 Run `npm run test:changed`, `npm run typecheck`, `npm run format` and
      `npx openspec validate --all`; regenerate any committed rendered outputs the horizon changes.
      Verify all four pass and the diff contains only expected generated changes.

## 6. Review follow-ups

- [x] 6.1 Hide the field when a model load starts (`style.setModel(null)`) and show it with the new
      model's own terrain material (`style.refreshHorizon()` once its meshes are in the scene), so a
      model change never shows the old field alone or a hard-edged slab without its field. Verify the
      load path still passes the revision and presentation browser tests.
- [x] 6.2 Test the two unverified promises: the slab and the field fade by the same amount under
      Transparency (a picture comparison of their brightness deltas with the ground on and off), and
      the field sits at the model's ground level (a street-level model reports -600 mm). Verify
      `tests/viewer-ground.test.ts` passes.
- [x] 6.3 Say in the spec, the design and `docs/rendering.md` that the field is derived from the
      model JSON, like the derived margin and the sun's decal, so an IFC shown without its JSON
      draws the slab alone. Verify `npx openspec validate --all` and `npm run format:check` pass.

## Workflow follow-up

- Open the pull request as a draft when the change number is taken, with before/after viewer
  pictures on the evidence branch.
- Archive the change once its pull request has merged.
