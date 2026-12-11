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
- [x] 2.4 Move the terrain fade to the horizon rim: `uGroundFade` becomes `(0.8 × reach, reach)`
      outside the plan-extent-and-eye box (8.1 adds the eye to the box), and the old
      `GROUND_FADE_START` / `groundShadowReachMm` solid start goes. Verify a `viewer-ground` picture
      shows no fade at the IFC slab's edge and a fade at the ring's rim.
- [x] 2.5 Extend both cameras' far planes to 20 km where they are made, and verify a browser test
      finds the horizon drawn in a perspective view with the far plane beyond its reach (so it is
      not clipped). The perspective far plane later followed the field (8.1) and the orthographic
      near plane moved behind the camera (9.1).

## 3. The horizon is observable and tested

- [x] 3.1 Add `window.__elmsteadHorizon` (level, bounds, visibility, both camera far planes) in
      `src/shared/viewer-hooks.ts` and the engine. Verify the hook reports the ring on in `plan`,
      `ifc` and `sketch`, off with `?ground=0` and `?style=blueprint`, in a snapshot with the ground
      on, the perspective far plane beyond the ring's bounds, and the orthographic one fixed at its
      20 km (depth, not the field's span).
- [x] 3.2 Extend `tests/viewer-ground.test.ts`: the ring's inner bounds equal `__elmsteadGround`'s
      outer bounds, it follows the Ground switch and the style, and picture comparisons with
      `?ground=0` are unchanged. Verify the test file passes.

## 4. Documentation

- [x] 4.1 Update `docs/rendering.md` (the ground section describes the viewer-only horizon field:
      same colour and transparency, held around the camera, a rim beyond view, not exported, hidden
      with the Ground switch and `blueprint`; the Sun section no longer says the shadow stops at the
      ground's outer edge; the plan page and sketch paper below the horizon become ground) and
      `docs/ifc.md`'s "This repo" row (the field is viewer-only and reaches the horizon).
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

## 7. Low and under-ground views

- [x] 7.1 Lower the perspective camera's near plane from OBC's 1 m to 0.1 m where the far plane is
      set, so an eye a fraction of a metre above the ground does not have the foreground ground
      clipped away as a band of backdrop. Verify a street-level picture shows ground across its foot,
      and that the depth-ranked grid, floors and ground still draw in order.
- [x] 7.2 Draw the field from below as well, as its underside, so the ground plane is there from
      every angle: the ring is held twice, the second copy wound and facing down, so the slab's
      front-side material draws one of them from any side (`reversedWindings` in
      `lib/ground-shape.ts`) and the IFC's solid slab is left single-sided, which keeps Transparency
      from blending its faces twice. Verify a camera under the ground still reports the field drawn
      and the picture shows ground above the horizon where the page showed with the ground off.
- [x] 7.3 Say both in the spec delta (street-level eye; eye below the ground), the design and
      `docs/rendering.md`.

## 8. The field follows the eye

- [x] 8.1 Hold the ring around the camera as well as the slab: the outer rectangle includes the
      eye, and the reach is `max(5 km, camera height × 1,000)`, so the ground still meets the
      horizon however far the view travels or rises. Rebuild the ring when the eye has moved an
      eighth of its reach or the reach has changed by a tenth; follow the fade's centre (the slab
      together with the eye) every frame; and return the far plane the field needs for the engine
      to apply. Verify the reach and far plane grow with the camera's height.
- [x] 8.2 Test a camera 8 km away and 3 km up: the ground fills the foot of the picture where the
      page showed, and `__elmsteadHorizon` reports a reach beyond a thousand kilometres. Verify the
      near and close views, the view from below and the top view are unchanged.
- [x] 8.3 Say the camera-surrounding field in the spec delta (ground to the horizon in every
      direction; a distant or high view), the design and `docs/rendering.md`.

## 9. The zoomed-out orbit view

- [x] 9.1 Put the orthographic camera's near plane behind it (−20 km, symmetric with its far plane):
      OBC zooms the orthographic views by widening the frustum without moving the camera, so a
      zoomed-out view holds ground nearer than the camera, which a 0.1 m near plane cuts away as a
      band of page across the foot of the picture. Verify a zoomed-out orbit view fills its foot
      with ground and the standard views and plan-versus-3D pictures are unchanged.
- [x] 9.2 Test the real UI: load an orbit view (orthographic), wheel it out, and compare the foot of
      the picture with the ground on and off. Verify the test fails without 9.1 and passes with it.
- [x] 9.3 Say the zoomed-out orthographic view in the spec delta, the design and
      `docs/rendering.md`.

## 10. Review follow-ups

- [x] 10.1 Test the per-frame follow without a browser: an eighth-of-the-reach move and a tenth rise
      rebuild the ring, smaller ones do not, the far plane follows the height, an absurd URL camera
      stays finite and can return, and the field shows only with the model's terrain material, the
      ground switch and a style that draws it. Verify `tests/style-effects.test.ts` passes.
- [x] 10.2 Clamp a non-finite or absurd camera pose in `followCamera` and a bad reach or eye in
      `groundHorizonGeometry`, so the ring and far plane stay finite instead of wedging the field at
      an impossible pose.
- [x] 10.3 Dispose the field's group and geometries on teardown; reset the far plane when the model
      goes; stop rebuilding while the field is hidden; shrink the perspective far plane only after a
      fifth of the need has gone.
- [x] 10.4 Strengthen the ground tests: click the Ground switch and switch styles in-page, anchor
      the Transparency samples to the slab's measured half-extent, require the foot of the picture to
      be ground rather than a fraction of it, pin the reach and far plane at 3 km up, and derive the
      hook type from the shared declaration.
- [x] 10.5 Test the geometry defaults and bad inputs, and the normals-less winding copy; move the
      camera depth constant out of the ground-shape module and name it for what it is.
- [x] 10.6 Snap the ring to the camera on a deliberate view change (`setView`, `?camera=`, framing a
      change): the load builds it at the default view's pose, and the URL camera can stay inside the
      follow thresholds while still moving the eye, so the field differed from a fresh load. Wait for
      the storey change's shadow state to match a fresh load in the sun test, rather than its first
      hidden caster.

## Workflow follow-up

- Open the pull request as a draft when the change number is taken, with before/after viewer
  pictures on the evidence branch.
- Archive the change once its pull request has merged.
