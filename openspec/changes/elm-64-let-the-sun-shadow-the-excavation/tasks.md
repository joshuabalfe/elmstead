# Tasks

## 1. Give the sun rig the ground's shape

- [ ] 1.1 Pass the model's `groundSurface` polygons and plan bounds from `engine.ts` to the sun rig,
      recomputed whenever the rig attaches to a model (load, rebuild, revision switch) and disposed
      with the rig.
- [ ] 1.2 Add a unit test for the polygon-to-decal-geometry mapping: outline rings become triangles,
      holes stay holes, millimetres map to scene metres and plan +y maps to −z.

## 2. Shape the ground decal

- [ ] 2.1 Replace the decal's unit plane with geometry triangulated from the ground polygons, the
      way the plan's floor fills are (`THREE.ShapeUtils.triangulateShape`), and hide the decal when
      the model has no ground.
- [ ] 2.2 Extend `browser-sun` for `ifc` and `plan` with a sunken area (reuse the
      `test-ground-sunken` fixture from `tests/viewer-ground.test.ts`): with the sun on, the ground
      shadow ends at the cut edge and no shadow is drawn at the ground level over the hole.

## 3. Keep the screen-space pass on the ground

- [ ] 3.1 In `GROUND_SHADOW_SHADER`, reject a fragment whose visible surface lies behind the ground
      point by more than the pass's existing tolerance, as well as one in front of it.
- [ ] 3.2 Extend `browser-sun` for `sketch` and `blueprint`: the overlay stops at the cut edge, and
      the sunken floor shows either the sketch's real shadow or, for `blueprint`, no shadow at all.

## 4. Confirm the excavation takes the sun's shadow

- [ ] 4.1 Add a `browser-sun` case that samples the sunken floor and a pit wall with `ifc`: they
      darken with the sun on and match the no-sun picture when it is off.
- [ ] 4.2 Look at the pit walls in the captured pictures for shadow acne; adjust `normalBias` only
      if the picture needs it, and note the value in the design if it changes.

## 5. Describe the behaviour

- [ ] 5.1 Update the Sun section of `docs/rendering.md`: the ground's shadow follows the ground's
      surface and stops at a cut, and surfaces in a sunken area take the sun's shadow directly.

## 6. Checks

- [ ] 6.1 Run `npm run test:changed`, `npm run typecheck`, `npm run format` and
      `npx openspec validate --all`; confirm all pass, and regenerate any output the model tasks
      touch.

## 7. Follow-up

- [ ] 7.1 Archive the change and sync its delta into `openspec/specs/ifc-viewer/spec.md` once
      merged.
