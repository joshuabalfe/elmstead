# Tasks

## 1. Hidden casters in the sun rig

- [x] 1.1 Add a `setHiddenUnits(model, units)` method to `SunRig` that stores the hidden units,
      disposes proxies for units that became shown or for a replaced model, and returns once the
      missing proxies are built. Verify with `npm run typecheck`.
- [x] 1.2 Build one merged world-space `BufferGeometry` per hidden unit from
      `model.getItemsGeometry`, keeping position and index only, and cache it by unit id. Verify with
      a browser test that `window.__elmsteadSun().hiddenCasters` grows when a storey is hidden.
- [x] 1.3 Exclude glazing items from the proxy using `getItemsMaterialDefinition` and
      `styleOfColour`. Verify the existing "glazing receives but does not cast" browser test still
      passes, and that `hiddenGlazing` is greater than 0 when a hidden storey has windows.
- [x] 1.4 Put each proxy on layer 1 with `castShadow`, enable layer 1 on
      `light.shadow.camera`, and exclude the proxies from `info()`'s overlay count. Verify the
      existing overlays test reports 0.

- [x] 1.5 Leave an item out of a hidden unit's proxy when its geometry strays outside the item's
      own box: some items pack duplicate instance copies the renderer never draws, and casting them
      puts detached bars on the ground in lower-level views. Verify `hiddenOutside` grows while no
      such bar appears.
- [x] 1.6 Leave structural members out of a hidden unit's proxy: `getItemsGeometry` returns a
      displaced instance copy for them (roof trusses), whose shadow is the detached bars, while the
      walls, slab and roof enclosing them already carry the silhouette. Verify `hiddenStructure`
      grows and the bars are gone in a lower-level perspective view.

## 2. Wiring and lifecycle

- [x] 2.1 Expose the hidden units from `storey-motion` after every settled selection (instant apply,
      animated settle and `finish`) through a new `SceneContext.updateStoreyShadows`, and forward it
      to `SunRig.setHiddenUnits` in the engine. Verify with `npm run typecheck`.
- [x] 2.2 Make `sunRig.apply()` await the proxy build so a load, snapshot or sun toggle cannot
      report ready before its casters exist; drop builds superseded by a newer selection or model.
      Verify the storey-refresh browser test still matches a fresh load.
- [x] 2.3 Dispose every proxy when the sun is deactivated or the rig is disposed, and confirm the
      sun-off picture is unchanged. Verify the existing "turning the sun off" and "no-sun snapshot"
      tests.

## 3. Tests and documentation

- [x] 3.1 Add a browser test showing a storey alone with the sun on: `hiddenCasters` and
      `hiddenTriangles` are greater than 0, and the in-page picture equals a fresh `?storeys=` load.
- [x] 3.2 Rename and update the "hidden floor disappears from the shadows" test to assert the
      hidden floor still casts and the settled picture is identical to a fresh load.
- [x] 3.3 Run `npm run test:changed`, `npm run typecheck` and `npm run format`, and confirm
      `npx openspec validate --all` passes; update the change's tasks to reflect the result.

## 4. Review evidence

- [x] 4.1 Take before/after viewer screenshots with the sun on and one storey shown (the same
      camera as the ELM-55 one-storey picture) and confirm the hidden floor's shade replaces the
      sunlight-through-ceiling look.

## Workflow follow-up

- Archive the change and sync its delta into `openspec/specs/ifc-viewer/spec.md` once merged.
