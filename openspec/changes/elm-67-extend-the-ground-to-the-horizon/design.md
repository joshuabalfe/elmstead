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
`SceneContext.viewState()` already exposes `ground`.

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

- A literally infinite mesh or a screen-space ground: the field is a finite ring far beyond any
  camera the viewer reaches, not geometry without bounds.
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
treatment and could not be clipped with the section sweep the way the scene is).

**2. The horizon shares the loaded terrain material.**
The style finds the current model's terrain material (a `THREE.MeshLambertMaterial` whose colour is
`STYLES.terrain`, from the model's own meshes) and assigns it to the ring. Sharing it is
what makes the field indistinguishable from the slab: same colour, same 10% transparency, same
`onBeforeCompile` patch for every style, and blueprint's `m.visible = false` and the sketch's
`NO_INK` wash apply to both without extra wiring. When the current model has no terrain material
(an IFC without a ground element), the ring stays hidden, so the viewer never invents a ground the
IFC does not have.

**3. The style owns the ring and its visibility.**
`createStyle` adds the mesh to the scene once, rebuilds its geometry in `setModel`, and in `apply`
sets `visible = drawsGround(current) && host.groundShown()`. `StyleHost` gains
`groundShown(): boolean`; the engine implements it from `viewState().ground`. The Ground switch
already runs `applyViewChange`, which calls `style.apply()`, so no new toggle wiring is needed,
and `setStyle` re-applies too. The ring is at `groundY` like the grid; the section sweep needs no
work because `renderer.clippingPlanes` clips every material globally.

**4. The fade moves to the horizon rim.**
The fade is still the terrain shader's `uGroundFade` in scene metres, measured as distance outside
the building's plan extent (`uGroundBox`, unchanged). It becomes `(solid, margin)` with
`margin = (groundMargin(model) + HORIZON_REACH_MM) / 1000` and `solid = margin · 0.8`: solid across
the whole IFC slab and most of the ring, fading over the outermost kilometre. The slab's edge is
deep inside the solid region, so the old fade at the slab's margin disappears and the join is
invisible. The old `max(margin · 0.35, groundShadowReachMm)` solid start existed only to keep the
long shadow off faded ground; the horizon's solid region covers the shadow many times over, so it
goes.

**5. The camera's far plane moves beyond the ring.**
The engine sets both `world.camera.threePersp.far` and `threeOrtho.far` to 20 km (and updates their
projections) once, where the cameras are made. The ring's far corner is at most about 5 km plus the
ground margin from the building, comfortably inside it, and it stays inside while the user dollies
out. Near stays 1 m, so depth precision at the building (the smallest feature is a few
millimetres) is unaffected; the ratio only matters out at the flat, featureless ring.

**6. Nothing else changes.**
The ring is not in the decal geometry, the coverage mask or the shadow camera's field: the shadow's
reach is derived from the building's height and ends far inside the IFC slab. It is not a Fragments
item, so it is not pickable, named or measured to, and it belongs to no storey. It is not
exported: another IFC viewer still sees the finite terrace.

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
- **Depth precision from the far plane.** Moving far from 1 km to 20 km costs depth resolution
  linearly with distance, not near the building; the 24-bit buffer still resolves millimetres at
  the walls. Mitigation: standard views and picture tests.
- **Every ground picture changes.** 3D snapshots and rendered PNGs show ground where the backdrop
  was; picture-comparison tests use `?ground=0`, which hides the ring with the ground, and the
  committed outputs are regenerated.
- **A tall building's ground margin.** The ring starts where the slab ends, so a tall building's
  larger slab leaves a slightly narrower ring; the horizon is still at least 5 km from the plan
  extent, as the spec says.
