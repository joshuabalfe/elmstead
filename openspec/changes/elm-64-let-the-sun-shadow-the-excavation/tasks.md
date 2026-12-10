# Tasks

## 1. Give the sun rig the ground's shape

- [ ] 1.1 Add `setGround(surface: GroundSurface | null)` to the sun rig and call it from
      `engine.ts`'s `load()` with `groundSurface(json)` (or `null`) after the model box is known
      and before `fit(box)`. Replacing it disposes the previous decal geometry and mask; the rig's
      `dispose()` releases the current pair.
- [ ] 1.2 Add a unit test for the polygon-to-decal-geometry mapping: each polygon's first ring is
      the outline and the rest are holes, triangles index the concatenated ring list, millimetres
      map to scene metres (`x / 1000`), plan +y maps to −z, and every vertex carries `(0, 1, 0)`.
- [ ] 1.3 Add a unit test for the ground coverage mask: a square with a hole rasterizes hollow,
      points outside the bounds are 0, and the result is deterministic for the same polygons.

## 2. Shape the ground decal

- [ ] 2.1 Replace the decal's unit plane with world-space geometry from the ground polygons:
      vertices `(x / 1000, 0, -y / 1000)`, normal `(0, 1, 0)`, identity rotation and scale, and
      position `(0, groundY + 0.005, 0)`. `placeDecal` keeps only the shader uniforms. Hide the
      decal when the model has no ground.
- [ ] 2.2 Extend `browser-sun` for the ground receiver with a sunken area. Move the
      `test-ground-sunken` fixture out of `tests/viewer-ground.test.ts` into a shared support
      module (for example `tests/support/sunken.ts`) and publish it from both groups. In
      `blueprint`, whose fills are unlit, assert the hole's pixels are identical with the sun on
      and off (the old full-plane decal darkened them). In `ifc` and `plan`, sample the ground
      just inside the cut edge and just over the hole to show the drawn shadow stops at the edge.

## 3. Keep the screen-space pass on the ground

- [ ] 3.1 Carry the coverage mask (texture, plan bounds and size) through `SunShadow`, and in
      `GROUND_SHADOW_SHADER` sample it at the reconstructed ground point, drawing nothing where it
      is 0. Keep the existing in-front depth test and its `depth < 1.0` guard — do not reject on
      depth alone, or `blueprint`'s cleared background loses its whole ground shadow.
- [ ] 3.2 Extend `browser-sun` for `sketch` and `blueprint`: the overlay stops at the cut edge,
      `blueprint` still draws its ground shadow on unbroken ground, and the sketch's sunken floor
      shows its real shadow through the wash.

## 4. Confirm the excavation takes the sun's shadow

- [ ] 4.1 Add a `browser-sun` case on `models/elmstead` sampling the rear patio floor and a
      basement wall face at a low sun (`ifc`): both darken with the sun on, and the floor's
      shadow edge is the shadow map's, not the ground-level one.
- [ ] 4.2 Look at the patio in the captured pictures for shadow acne and for a dark band where
      walls meet the ground; adjust `normalBias` only if the picture needs it, and note the value
      in the design if it changes.

## 5. Describe the behaviour

- [ ] 5.1 Update the Sun section of `docs/rendering.md`: the drawn ground shadow follows the
      ground's surface and stops at a cut and at the ground's outer edge, and surfaces in a sunken
      area take the sun's shadow directly.

## 6. Checks

- [ ] 6.1 Run `npm run test:changed`, `npm run typecheck`, `npm run format` and
      `npx openspec validate --all`; confirm all pass, and regenerate any output the model tasks
      touch.

## 7. Follow-up

- [ ] 7.1 Archive the change and sync its delta into `openspec/specs/ifc-viewer/spec.md` once
      merged.
