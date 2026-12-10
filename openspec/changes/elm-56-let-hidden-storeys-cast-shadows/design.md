# Design

## Context

See proposal.md for motivation and `specs/ifc-viewer/spec.md` for the required behaviour.

The viewer hides storeys through Fragments' `setVisible`. That removes the hidden items from the
tiles' geometry (the worker's virtual tile controller makes hidden samples invisible and loads no
geometry for them), so a hidden storey is absent from the shadow map as well as the picture. The sun
rig (`src/frontend/scene/sun.ts`) marks the visible tiles as casters; the shadow camera, the ground
decal and the effect styles' screen-space ground shadow all read that one map, fitted to the full
model box.

The storey sweep plane is a renderer-global clipping plane, and the sun rig also gives it to each
shell material as a local plane with `clipShadows`, so the shadow pass honours the cut. Three ignores
renderer-global planes while rendering shadows; only a material's own planes with `clipShadows` are
used then.

## Goals / Non-Goals

**Goals:**

- A hidden storey (or hidden roof) keeps casting its full silhouette in every style, as if shown.
- Glazing in a hidden storey still lets sunlight through.
- The proxy is invisible to the picture, picking, overlays and the effect passes.
- The result is deterministic: a fresh load with `?storeys=` and an in-page floor change agree, and
  snapshots stay reproducible.
- With the sun off, nothing changes at all.

**Non-Goals:**

- Keeping hidden items in the Fragments tiles, or changing what `setVisible` means.
- Making the Diff ghost, labels, measurements or hidden furniture cast.
- Predicting per-item occluders analytically; the shadow map does the work.
- Changing the schema, IFC, plan drawings, styles or dependencies.

## Decisions

### Proxy casters, not a visibility trick

Three alternatives were considered:

1. **Hide with a global clipping plane and stop cutting shadows.** The plane can only hide a
   half-space, so it cannot express a custom `?storeys=` selection (for example basement + attic),
   it would keep every upper floor's tiles resident and drawn (clipped), and it would make the
   cut-away part of a shown storey's downpipe cast, breaking the section-plane rule. Rejected.
2. **Keep hidden items visible at opacity 0.** Tile materials are shared across items and storeys, so
   this needs per-item material splitting, would leave depth and picking side effects, and the
   painted picture would depend on the opacity path in ways the effect styles do not expect.
   Rejected.
3. **Build shadow-only proxy geometry for the hidden units.** The real visibility behaviour stays
   untouched, and only the shadow map gains the hidden silhouette. Chosen.

### Geometry from the model, cached per unit

`FragmentsModel.getItemsGeometry(localIds)` returns the worker's positions, indices and transform for
each item. Each hidden unit's data is merged into one `BufferGeometry` in world space, keeping only
position and index (the depth pass needs no normals, colours or UVs). The cache is keyed by unit id
(storey, or `roof:<storey>` for a roof), so stepping one floor up disposes the floor that became shown
and reuses every unit that is still hidden. Geometry is built only while the sun is on.

### Invisible through a render layer

Each proxy is a plain mesh with `castShadow = true`, `receiveShadow = false`, on layer 1. The main
camera stays on layer 0, so the proxy is not in the colour pass, the depth buffer, the effect passes
or any overlay raycast. The sun's shadow camera enables layer 1, so three's shadow pass (which tests
objects against the shadow camera's layers) includes it. This is cheaper and cleaner than
`colorWrite = false`, which would still rasterise every hidden triangle into the main pass.

### The proxy ignores the section plane

Proxy materials are not given the sweep planes and have `clippingPlanes = null`, so they cast their
full silhouette. Three does not apply the renderer's global planes during shadow rendering, so no
special handling is needed; shown geometry keeps its local `clipShadows` planes and stays cut. The
proxy is only ever a caster, so ignoring the cut is exactly the intent.

### Glazing stays transparent

Before building a unit's geometry, `getItemsMaterialDefinition` gives each item's IFC material colour;
`styleOfColour` recognises the glazing colour exactly as the visible tiles do today, and those items
are left out of the proxy. Ground items are not in any unit.

### Stray and displaced items

`getItemsGeometry` does not always return an item where the renderer draws it. Some items carry
duplicate instance copies placed away from the element; and structural members (roof trusses) come
back as a single displaced copy, with `getBoxes` agreeing with that copy, so it cannot be told apart
by clipping. The renderer never draws these copies, so a proxy that casts them puts detached bars on
the ground in lower-level views.

Each item's triangles are therefore clipped to the item's own box from `getBoxes`, an item is left
out when any of its triangles were pruned, and structural members are left out altogether: they sit
inside the roof and walls that already carry the hidden storey's silhouette. `hiddenOutside` reports
the pruned triangles and `hiddenStructure` the skipped members, so the two filters stay visible to
the tests.

### Data flow and timing

`storey-motion` already knows the settled target and the units' item ids. After a selection settles
(instant application, animated settle, or `finish`), it computes the hidden units - every unit not in
the target, with the same furnishings rule used for visibility - and awaits a new
`ctx.updateStoreyShadows(model, hidden)`. The engine forwards that to the sun rig, which stores the
latest state, disposes proxies for units that became shown, and builds the missing ones when the sun
is on. `sunRig.apply()` also awaits the build, so a load or a sun toggle cannot report itself ready
before its casters exist. A generation counter drops any build overtaken by a newer selection or a
model change. Each completed build invalidates the shadow map.

## Risks / Trade-offs

- **GPU memory** grows by the hidden units' geometry while the sun is on; with one floor shown that is
  roughly the rest of the building. Mitigation: per-unit cache, disposal on show/deactivate, and no
  proxies while the sun is off. If a large model proves too heavy, per-item boxes from `getBoxes`
  can replace the full geometry behind the same interface.
- **Build latency** on the first floor change of a model. Mitigation: one batched worker call, cached
  per unit, and accepted at the settle point where the sweep already waits for Fragments.
- **Streaming tiles**: proxy geometry comes from the worker, not the loaded tiles, so a streaming
  model does not need to reload a hidden floor to cast it; a later tile arrival cannot remove it.
- **Context loss**: proxies are ordinary scene objects and survive the renderer replacement; the rig's
  `reapply()` keeps the shadow camera layers and the shadow map settings.
- **Glazing detection** depends on material colours, the same assumption the current caster marking
  makes; a model whose glazing colour is changed would be treated as an opaque caster, as today.

## Open Questions

None.
