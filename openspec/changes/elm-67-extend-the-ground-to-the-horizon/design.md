# Design

## Context

The ground the viewer draws is the IFC's `TERRAIN` element, loaded by Fragments like any other
element. `groundSurface(model)` (`src/shared/geometry/ground.ts`) derives it: the building's plan
extent plus a margin (now derived from the height, ELM-66), less the holes over the building and
sunken slabs. The same surface shapes the sun's shadow decal and its coverage mask
(`src/frontend/scene/sun.ts`, `src/frontend/lib/ground-shape.ts`), and the IFC writer exports it.

The viewer's presentation lives in `createStyle` (`src/frontend/scene/style.ts`): it owns the
terrain fade uniforms (`uGroundBox`, `uGroundFade`), patches every terrain-coloured material for
each style, and applies the style's effect (the sketch wash, the blueprint pass, the screen-space
shadow overlay). `StyleHost` is the subset of the scene context the style reads, and
`SceneContext` already exposes `currentModel()` and `viewState()` (including `ground` and `xray`).

The perspective and orthographic cameras both start with a 1000 m far plane (OBC's
`OrthoPerspectiveCamera`), well short of a horizon field.

## Goals / Non-Goals

**Goals:**

- No visible edge: the ground continues from the IFC slab to the horizon, in every style that
  draws the ground, with the same colour, opacity and lighting.
- The IFC, the plan, the sun's decal, the coverage mask and the shadow-camera fit are untouched.
- One implementation of the fade and style patches: the horizon is the same surface as the ground
  to the style, not a second presentation to keep in sync.

**Non-Goals:**

- A literally infinite mesh or a screen-space ground: the field is a finite ring beyond the
  distances the views use for a building, not geometry without bounds.
- Exporting the field, making it pickable, or giving it its own colour.
- Changing `groundSurface`, `groundMargin` or the shadow receivers.

## Decisions

**1. The horizon is a viewer-only rectangular ring outside the derived surface.**
The ring runs from `groundSurface`'s outer rectangle to that rectangle grown by
`HORIZON_REACH_MM = 5_000_000` (5 km), at the ground level. The inner edge is the slab's exact
outer edge, so the join has no gap and no overlap. The holes are all inside the surface rectangle
(the plan extent bounds every storey's geometry), so the ring needs none. Geometry: four quads,
eight `x/z` corners, normals up, built in `src/frontend/lib/ground-shape.ts` beside the decal and
mask builders and unit-tested without a renderer.

Alternatives considered: growing `groundSurface` (see the proposal — a meaningless exported site,
a collapsed coverage mask, a shadow frustum spread over kilometres); one huge plane with the
building cut out by the coverage mask (the decal, mask and IFC slab still need the finite surface,
and the ground material would gain a second use of the mask for no visual gain); a screen-space
plane drawn in the post pass (every style draws its ground through its own scene pass — the sketch
wash, the blueprint's absence, the plan fills — so a post-pass plane would duplicate each style's
treatment and could not be clipped with the section sweep the way the scene is). The field is
derived from the model JSON, as the ground's margin, decal and mask are; an IFC shown without its
JSON keeps the IFC's slab alone.

**2. The horizon shares the loaded terrain material.**
The style reads the current model through `StyleHost` (a new `currentModel():
FragmentsModel | null`, already on the scene context), traverses its meshes for a
`THREE.MeshLambertMaterial` whose colour is `STYLES.terrain`, and caches it on the first `apply()`
after `setModel`. That first apply runs before Transparency has swapped in its copied material, so
the cache holds the original; later applies keep it while `setModel` clears it for a new model.
Sharing it is what makes the field indistinguishable from the slab: same colour, same base
transparency, same `onBeforeCompile` patch for every style, and blueprint's `m.visible = false` and
the sketch's `NO_INK` wash apply to both without extra wiring. When the current model has no
terrain material (an IFC without a ground element), the ring stays hidden, so the viewer never
invents a ground the IFC does not have.

**3. The terrain's alpha is one shared value, so Transparency fades the field with the slab.**
Fragments draws Transparency by switching the faded items to a copied material
(`model.setOpacity`), and the style patches that copy through the material hook. A field sharing
only the slab's original material would stay opaque while the slab went to `FADE`. Instead the
terrain patch sets `diffuseColor.a` itself — `uTerrainAlpha · fade` — from a uniform object every
terrain material shares; `uTerrainAlpha` is `1 - STYLES.terrain.transparency` normally and that
value times `FADE` under Transparency. The slab, its faded copy and the field then agree exactly,
and `apply()` reads `viewState().xray` to set it.

**4. The style owns the ring and its visibility.**
`createStyle` adds the mesh to the scene once, rebuilds its geometry in `setModel`, and in `apply`
sets `visible = drawsGround(current) && viewState().ground`. `StyleHost` gains a narrow
`viewState(): { ground: boolean; xray: boolean }`; the scene context already provides it, so no
engine wiring is needed. The Ground switch already runs `applyViewChange`, which calls
`style.apply()`, so no new toggle wiring is needed, and `setStyle` re-applies too. A model change
is the one transition nothing else covers: the engine calls `style.setModel(null)` when a load
starts, so the old field is hidden with the model it belongs to, and `style.refreshHorizon()` once
the new model's meshes are in the scene, so the new slab is drawn with its field rather than
ending at its edge until the end of the load. The ring is at `groundY` like the grid; the section
sweep needs no work because `renderer.clippingPlanes` clips every material globally.

**5. The fade moves to the horizon rim.**
The fade is still the terrain shader's `uGroundFade` in scene metres, measured as distance outside
the building's plan extent (`uGroundBox`, unchanged). It becomes `(solid, margin)` with
`margin = (groundMargin(model) + HORIZON_REACH_MM) / 1000` and `solid = margin · 0.8`: solid across
the whole IFC slab and most of the ring, fading over the outermost kilometre. The slab's edge is
deep inside the solid region, so the old fade at the slab's margin disappears and the join is
invisible. The old `max(margin · 0.35, groundShadowReachMm)` solid start existed only to keep the
long shadow off faded ground; the horizon's solid region covers the shadow many times over, so it
goes.

**6. The camera's far plane moves beyond the ring.**
The engine sets both `world.camera.threePersp.far` and `threeOrtho.far` to 20 km (and updates their
projections) once, where the cameras are made. The ring's far corner is at most about 5 km plus the
ground margin from the building, comfortably inside it at the distances the views use; an extreme
dolly-out can outrun it, but the building is sub-pixel there. Near stays 1 m, so perspective depth
precision at the building (the smallest feature is a few millimetres) is unaffected: it depends on
near, not far. The orthographic camera's linear precision at 20 km is about a millimetre.

**7. Nothing else changes.**
The ring is not in the decal geometry, the coverage mask or the shadow camera's field: the shadow's
reach is derived from the building's height and ends far inside the IFC slab. It is not a Fragments
item, so it is not pickable, named or measured to, and it belongs to no storey; hovering the field
names nothing while the slab keeps its own hover, so the slab's edge stays the boundary of what can
be picked. It is not exported: another IFC viewer still sees the finite terrace.

## Risks / Trade-offs

- **A hairline at the join.** Two meshes meeting at an exact edge can leave a one-pixel crack from
  rasterisation. Both use the same doubles (`groundSurface`'s bounds) and the same level, and the
  ground is very slightly transparent, so a crack would show the backdrop. Mitigation: share the
  exact coordinates with no overlap; check a grazing-angle picture; if a crack shows, drop the ring
  a millimetre and tuck it under the slab.
- **The sketch wash over a huge field.** Sharing the material keeps the wash identical, but the
  ragged edge the sketch draws around the old ground edge may read differently when it is at the
  horizon. Mitigation: check the sketch picture; if the rim reads badly, soften the sketch's fade
  band at the rim rather than special-casing the ring.
- **Depth precision from the far plane.** Perspective precision depends on the near plane, so the
  walls keep their millimetres; the orthographic camera's linear precision at 20 km is about a
  millimetre, far coarser than the building needs. Mitigation: standard views and picture tests.
- **The ground takes the backdrop's place.** An endless ground fills every view that sees the
  ground plane, so the plan style's white page and the sketch's paper below the horizon become
  ground. That is what "to the horizon" means, but it changes every ground picture, including the
  3D renders; `blueprint` and `?ground=0` keep the old backdrop. Mitigation: regenerate the
  committed outputs and look at each style's picture in the task's evidence step.
- **Every ground picture changes.** 3D snapshots and rendered PNGs show ground where the backdrop
  was; picture-comparison tests use `?ground=0`, which hides the ring with the ground, and the
  committed outputs are regenerated.
- **A tall building's ground margin.** The ring starts where the slab ends, so a tall building's
  larger slab leaves a slightly narrower ring; the horizon is still at least 5 km from the plan
  extent, as the spec says.
