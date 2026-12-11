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

**1. The horizon is a viewer-only ring around the slab, held around the eye.**
The ring runs from `groundSurface`'s outer rectangle to that rectangle grown by a reach, at the
ground level. The inner edge is the slab's exact outer edge, so the join has no gap and no overlap.
The holes are all inside the surface rectangle (the plan extent bounds every storey's geometry), so
the ring needs none. Geometry: four quads, eight `x/z` corners, normals up, built in
`src/frontend/lib/ground-shape.ts` beside the decal and mask builders and unit-tested without a
renderer.

The outer edge does not sit at a fixed distance from the building: it holds the camera too, and the
reach is `max(5 km, camera height × 1,000)`. A plane's horizon is at infinity, so a finite edge is
only invisible while its angle below the horizon is a fraction of a pixel; at a 1.7 m eye 5 km is
already 0.02° below, but at a 3 km-high view 5 km is 30° — a disc in the middle of the page, which
is what a zoomed-out or panned-away camera showed. Keying the reach to the height keeps the far
edge under a tenth of a degree below the horizon at every zoom (about 0.06°, roughly a pixel), and
expanding the rectangle to hold the eye keeps the camera inside the field wherever it goes. The ring
is rebuilt when the eye has moved an eighth of the reach or the reach has changed by a tenth, so a
moving camera does not rebuild it every frame; the fade's centre and the far plane follow every
frame (see decisions 5 and 6).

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
sets `visible = drawsGround(current) && viewState().ground` with a terrain material. `StyleHost`
gains a narrow `viewState(): { ground: boolean; xray: boolean }`; the scene context already
provides it, so no engine wiring is needed. The Ground switch already runs `applyViewChange`, which
calls `style.apply()`, so no new toggle wiring is needed, and `setStyle` re-applies too. A model
change is the one transition nothing else covers: the engine calls `style.setModel(null)` when a
load starts, so the old field is hidden with the model it belongs to, and
`style.refreshHorizon()` once the new model's meshes are in the scene, so the new slab is drawn
with its field rather than ending at its edge until the end of the load. The ring is at `groundY`
like the grid; the section sweep needs no work because `renderer.clippingPlanes` clips every
material globally.

The field is a single plane, and the ground is meant to be there from every angle, so the ring is
held twice — the same triangles, one copy wound and facing down. With the slab's front-side
material exactly one copy is drawn from any side: from below the eye sees the field's underside, at
the same level and with the same fade at the rim, rather than the surface vanishing or ending at
the slab's edge. This costs nothing per frame and needs no camera tracking. Making the material
`DoubleSide` instead would have made the IFC's solid slab two-sided too, and its two faces would
blend twice under Transparency, darkening it; the extra mesh leaves the slab alone. The copy facing
down carries downward normals, so its underside shades as the slab's own underside does and the
join does not show from underneath either.

**5. The fade moves to the far rim, which follows the eye.**
The fade is still the terrain shader's `uGroundFade` in scene metres, measured as distance outside
a plan box (`uGroundBox`). The box is now the ground that must stay solid: the building's plan
extent together with the camera's plan position, so the ground is solid from the slab to the eye
and around both however far the view travels. The fade is `(0.8 · reach, reach)` outside that box,
with `reach` the ring's own reach: the rim lies at the far edge of the field, beyond the visible
horizon at every zoom, and the visible ground never fades. The old
`max(margin · 0.35, groundShadowReachMm)` solid start existed only to keep the long shadow off
faded ground; the solid region covers the shadow many times over, so it goes. The box and the fade
are uniform writes, so they follow a moving camera every frame.

**6. The camera sees the whole field, and a low eye sees the ground.**
The orthographic camera's far plane stays at 20 km: orthographic depth is linear, and a longer far
plane would coarsen the plan view's depth ranking (about a millimetre at 20 km, a couple across the
±20 km range below), while the top view never needs more. Its near plane, though, goes behind the
camera: OBC keeps the orthographic camera a short distance from the target and zooms by widening the
frustum, so a zoomed-out orbit view holds ground that is nearer to the viewer than the camera
itself. With OBC's 0.1 m near plane that ground is clipped away, leaving a band of page across the
foot of every zoomed-out view — the street-level symptom again, from a different cause. An
orthographic projection has no perspective divide, so the near plane can sit at −20 km, symmetric
with the far plane; the depth buffer then ranks the whole 40 km linearly, still about two
millimetres at the building. The perspective camera's far plane follows the field: the style
returns it with the ring it built (`2 ×` the corner distance from the eye, floored at 20 km) and
the engine applies it before drawing, so the far rim is never clipped no matter how high the view
rises. Perspective depth precision is governed by the near plane, not the far one, so this leaves
the building's millimetres untouched. The engine also lowers the perspective camera's near plane
from OBC's 1 m to 0.1 m: at street level the eye can be a fraction of a metre above the ground, and
with a 1 m near plane the foreground ground is closer than the plane and is clipped away, a band of
backdrop across the foot of the picture — the field's edge again, just at the camera. First-person
mode already lowers the near plane to 0.05 m for the same reason (scene/walk.ts), and the tests
read millimetres at the building, where a 0.1 m near plane still resolves about a millimetre in a
24-bit depth buffer.
The polygon offsets that rank the coplanar grid, floors and ground are differences of depth-buffer
units, so their order is unchanged.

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
- **Depth precision from the far plane and a lower near plane.** Perspective precision depends on
  the near plane, so lowering it from 1 m to 0.1 m trades about ten times the depth resolution at
  the building: still about a millimetre at the distances the views use, and first-person mode
  already runs at 0.05 m. The orthographic camera's symmetric ±20 km range is linear and about two
  millimetres at the building. The grid, the floors and the ground keep their order because the
  polygon offsets rank them in depth-buffer units, not world units. Mitigation: the standard views,
  the picture-comparison tests and the plan-versus-3D comparison.
- **The field rebuilds as the camera moves.** The ring's geometry holds the eye, so it is rebuilt as
  the view travels or rises: about 24 vertices, and only once per eighth of the reach, so a moving
  camera rebuilds it a handful of times a second at most. The fade's centre and the far plane are
  per-frame uniform and camera writes. Mitigation: the browser tests drive the camera and check the
  picture after it settles.
- **Very large distances at high zooms.** Kilometres up, the reach and the far plane are thousands of
  kilometres; the vertices stay a flat plane and perspective precision is governed by the near
  plane, so nothing in view degrades. The plane's corners quantise in float32 at that size, but they
  are outside the picture.
- **The ground takes the backdrop's place.** An endless ground fills every view that sees the
  ground plane, so the plan style's white page and the sketch's paper below the horizon become
  ground. That is what "to the horizon" means, but it changes every ground picture, including the
  3D renders; `blueprint` and `?ground=0` keep the old backdrop. Mitigation: regenerate the
  committed outputs and look at each style's picture in the task's evidence step.
- **Every ground picture changes.** 3D snapshots and rendered PNGs show ground where the backdrop
  was; picture-comparison tests use `?ground=0`, which hides the ring with the ground, and the
  committed outputs are regenerated.
- **A tall building's ground margin.** The ring starts where the slab ends, so a tall building's
  larger slab leaves a slightly narrower ring; the field still reaches at least 5 km past the plan
  extent and the eye, as the spec says.
