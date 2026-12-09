# Design

## Context

See `proposal.md` for the motivation. The current state that shapes the approach:

- The viewer builds OBC's `SimpleScene` and calls `setup()` with no config
  (`src/frontend/scene/engine.ts:159-163`). That creates one white directional light (intensity 1.5,
  position `(5, 10, 3)`, target at the origin) and one ambient light. The app configures neither.
  OBC builds the ambient light from the directional config, so it is also intensity 1.5. OBC exposes
  only colour, intensity and position; it has no target, shadow, bias or map-size API. The scene
  origin is the building's outside south-west corner, not its centre.
- Fragments draws solid IFC surfaces as ordinary `THREE.Mesh` tiles with `MeshLambertMaterial`,
  added to `model.object` through `model.tiles.onItemSet`. `model.tiles` is a `DataMap` that can
  also be iterated, so tiles created before the rig attaches can still be found. No mesh sets
  `castShadow` or `receiveShadow`. three r187 has shadow mapping off, a 512² PCF map and a ±5 m
  orthographic shadow camera; `PCFSoftShadowMap` warns and falls back to PCF. A changed shadow
  camera needs an explicit `updateProjectionMatrix()`: three only calls it when it creates the map
  or the map type changes.
- `StyledRenderer` draws `plan` and `ifc` directly through `SimpleRenderer.update()`.
  `blueprint` and `sketch` go through a composer plus a straight overlay stage. The sun is applied
  in every style: the direct styles lay a shadow decal on the ground, and the effect styles draw
  the ground shadow as a final screen-space overlay after their composer, so the effect's colour
  target is never touched.
- OBC's `SimpleRenderer.setupRenderer()` sets `localClippingEnabled = true`; its
  `onContextBack()` builds a new `WebGLRenderer` without calling `setupRenderer()`, so after a
  context loss local clipping and every shadow setting must be restored explicitly.
- The section plane is permanent: `src/frontend/scene/storey-motion.ts:101-104` assigns it to the
  renderer for the viewer's life, and it rests at the top of the shown units (around
  `storey-motion.ts:441-443`), cutting elements such as a downpipe that run past the floor. three's
  shadow pass ignores the renderer's global plane.
- The styles are not interchangeable for lighting. `plan` overwrites up-facing output with flat
  charcoal and discards the ground's top; `blueprint` replaces `outgoingLight` with flat fills and
  is documented as unlit; `sketch` derives its washes from the lit colour but fakes its ground
  shadow from a fixed screen direction.
- Determinism is a written contract: effects never read the clock
  (`src/frontend/scene/effects/types.ts:6-9`), and `tests/snapshot.test.ts` requires an in-page view
  switch to match a fresh load pixel for pixel.
- `site.northAngle` is available; there is no latitude, longitude, date or timezone
  (`src/shared/schema/schema.ts:584-593`). It arrives asynchronously with the model JSON, after the
  viewer starts.
- The change assumes the viewer styles from `elm-52-add-viewer-visual-styles` (the code has them;
  the main spec is behind the change). It scopes the sun to `ifc` and does not add or change a
  style, so ELM-52 should archive first, or the two changes should be coordinated if the style
  requirements move.

## Goals / Non-Goals

**Goals:**

- One opt-in control that moves a sun across a true east → south → west arc and lets the
  user read morning, midday and afternoon by eye.
- Cast shadows in every style, each keeping its own look, that obey the visibility rules the
  viewer already has.
- No change to any existing picture, URL, snapshot or test while the sun is off.
- A deterministic sun: the same `?sun=` on the same model always draws the same picture.

**Non-Goals:**

- A physically correct solar position, a date, a time zone or a site location.
- A sky, an environment map, tone mapping or other indirect light.
- New `npm run render` variants or new generated PNG sets.
- Any schema, model, IFC or dependency change.

## Decisions

### 1. The viewer owns a sun rig instead of driving OBC's light API

OBC's config can change the directional light's position, colour and intensity, but not its target,
its shadow camera, its bias or `castShadow`. Its target stays at the scene origin, which is the
building's outside south-west corner, so aiming it at the model would need direct mutation anyway.
The change adds `src/frontend/scene/sun.ts`, which:

- creates its own `THREE.DirectionalLight` and adds its `target` to the scene, at the model's
  bounding-box centre;
- hides OBC's directional light and restores it when the sun is off;
- stores the live ambient light's colour and intensity when it activates, lowers the ambient to a
  tuned level (starting around 0.65) so the shadows read, and restores the stored values exactly
  when it deactivates or is disposed;
- sets `world.renderer.three.localClippingEnabled = true` while active even though OBC's constructor
  sets it, because a context swap loses it.

Alternative considered: OBC's `ShadowedScene`. Rejected. It is single-cascade with a 512 default, its
shadow update is asynchronous, its declared config (`shadows: { cascade, resolution }`) disagrees with
what the runtime reads (top-level `cascade`/`resolution`), and it constructs a `DistanceRenderer`
that requires `world.renderer` and `world.camera`, so the engine would have to reorder renderer and
camera creation before `scene.setup()`. It also offers less control over the shadow camera and bias.

### 2. The arc and its orientation are a pure function in `lib/sun.ts`

The slider value `u` runs 0 → 1. The sun's compass azimuth is `A = 90 + 180u` degrees clockwise from
true north, so 0 is east, 0.5 is south and 1 is west: a stylised UK day from sunrise through noon
to sunset. Elevation follows a fixed curve, starting at 20° at the ends and peaking at 60° in the
middle (`20 + 40·sin(πu)`); the 20° floor keeps the light usable and stops the shadows running
past the ground. These numbers are starting values to tune visually; the spec fixes only the arc's
compass ends and that the middle is south.

With `a = site.northAngle` (counter-clockwise from plan +y, 0 when absent), the unit vector from the
model toward the sun in scene coordinates (Y up, plan +y along −Z) is:

```
x = cos(E) · sin(A − a)
y = sin(E)
z = −cos(E) · cos(A − a)
```

The light sits at `target + direction · d`, where `d` is several times the model radius. The formula
is unit-tested for `a = 0` (east at +x, south at +z, west at −x) and for a turned
model, so a mirrored sun path fails a fast unit test rather than a screenshot review.

Alternatives considered: a real solar position from a location and date (out of scope by the
proposal); two azimuth/elevation sliders (the user asked for one slider and a time estimate).

### 3. The sun is drawn in every style, each in its own look

The rig applies the light in every style and each style draws what its materials already do with
it. `ifc` gets full Lambert lighting. `plan` keeps its flat fills: each floor's top is drawn by a
`MeshLambertMaterial` carrier that shades only through `getShadowMask()`, so the no-sun picture is
unchanged and the sun only darkens the floor where the building shadows it. `blueprint` keeps its
flat fills. `sketch` keeps its washes and hatches, and gates its old faked ground shade on the sun
so the real shadow replaces it rather than doubling it.

The ground shadow is drawn in two ways for the same reason. The direct styles (`plan`, `ifc`) put a
`ShadowMaterial` decal on the ground, which the ordinary render path lights and shadows. The effect
styles (`blueprint`, `sketch`) draw a full-screen overlay after `composer.render()`: it reconstructs
the ground from the scene depth, rejects ground hidden behind the building, and darkens it from the
light's depth texture. Drawing it after the effect is what keeps the style's colour target, and so
its wash, intact; putting the same shadow inside the composer changed the sketch's decode and made
the building translucent.

The terrain's fade is fixed to OBC's no-sun lighting formula, so the ground's colour does not change
with the sun. OBC's directional light is hidden while the sun is on and its ambient is lowered so the
shadows read; both are restored exactly when it goes off.

`?sun=` does not change the style. A hand-written `?sun=0.75` alone opens in the normal default
style with the sun on, and `?style=plan&sun=0.75` shows the sunlit plan. This keeps the existing
default-style and "`?style=plan` SHALL force a style" contracts, and leaves the sun a parameter
about lighting, not presentation.

Alternatives considered: leave the light applied but let the other styles ignore it, which is the
first implementation; it worked for `ifc` but changed `plan`'s oblique wall sides and `sketch`'s
washes, so each style got a deliberate rendering of the shadow instead. Also considered: make a
valid `?sun=` with no `?style=` select `ifc` at load; rejected because it contradicts the existing
default-style scenario and makes the style depend on a lighting parameter.

### 4. The light and shadow camera are owned and fitted by the rig

While active, the rig sets the directional light's colour and intensity from `u`: white at midday,
warming and dimming toward the ends. A starting point is intensity 1.8 and `#ffffff` at the middle,
1.0 and `#ffdcae` at the ends. The ambient drops to about 0.65. The exact values are tuned against
rendered pictures.

The shadow camera is fitted to the **full model plus the ground margin**, not `shownBox()`: the
frustum must not change when floors are hidden, and the ground extends `GROUND_MARGIN` (5 m) beyond
the building. On each load, rebuild or revision switch the rig takes the new `model.box` (the same
box the engine caches for framing), converts the margin from millimetres to scene metres, centres
the light target on the result, and sets an orthographic shadow camera of `±r` around the centre
(where `r` is the bound sphere's radius), with near/far tight around the light distance. After every
change to the camera it calls `light.shadow.camera.updateProjectionMatrix()`; without that, three
keeps the old projection until the map is recreated.

The field is fitted to the **current sun**, not the lowest one: the shadow reach is
`height / tan(elevation)`, and the low-sun reach is only needed near the ends of the arc. The map
is 4096² PCF where the device's `maxTextureSize` allows it, with a small `normalBias` (0.02–0.05 m).
The disc and the light's frustum cover the footprint's **diagonal** plus the reach, so a shadow
along a diagonal is not cut off or faded; the soft edge starts where the shadow ends. `PCFSoftShadowMap`
is not used because three r187 falls back to PCF.

Alternative considered: fit to `shownBox()`. Rejected because it shrinks and grows with the storey
selector and would cut ground shadows.

### 5. Shadow flags are set on shell tiles, including tiles that already exist

The rig attaches to the current `FragmentsModel` whenever it becomes current (load, rebuild,
revision switch), and detaches from the previous one. On attach it iterates `model.tiles` to mark
the tiles that already exist, then subscribes to `tiles.onItemSet` for later ones; `onItemSet` fires
only when a tile is created, not when it is updated. It marks meshes as casters and receivers, and
never traverses `model.object` wholesale, so stair-edge `LineSegments`, diff outlines, labels and
measurement layers are not flagged. The Diff ghost is a separate `FragmentsModel` and is never
attached, so it cannot cast. Hidden storeys are compacted out of the tiles by Fragments, so they do
not cast at rest.

Glazing is classified from the shared IFC style constants (`src/shared/ifc/styles.ts`,
`STYLES.glazing`), not from opacity alone: glazing tiles get `castShadow = false` and
`receiveShadow = true`, so sunlight passes through the glass. The ground/terrain mesh gets
`receiveShadow = true`; a flat ground need not cast. Materials Fragments creates later are covered
by the material hook, but that hook only adds clipping planes: `castShadow` and `receiveShadow` are
mesh properties, so they are set per tile, not per material.

Alternative considered: flag every `Mesh` under `model.object`. Rejected; it would turn stair edges
and diff outlines into casters and would risk catching overlay geometry.

### 6. The section plane is mirrored for as long as the rig is active

three's shadow pass ignores the renderer's global clipping plane. Without a fix, the resting plane
would not cut shadows: a downpipe that runs past the shown floor, or a floor shown alone, would
cast from geometry the user cannot see.

The rig assigns the **same** plane array the storey sweep owns (`sweepPlanes` in
`src/frontend/scene/storey-motion.ts`, holding one `THREE.Plane`) to each shell material's
`clippingPlanes` and sets `clipShadows = true`. The plane's constant is mutated in place by the
sweep, so no per-frame work is needed. The planes stay attached for the whole time the rig is
active and are cleared only on deactivate or dispose. The rig also sets
`renderer.localClippingEnabled = true` itself, because it is required for both the normal and the
shadow pass and OBC loses it after a context swap. New materials get the same treatment through the
material hook. `style.apply()` does not touch `clippingPlanes`, so no re-application after a style
apply is needed.

Alternative considered: a custom depth material that applies the plane. It needs the same plane and
the same lifetime, and it would have to reproduce three's depth material; the per-material plane is
smaller for this change.

### 7. The shadow map is dirtied after a change settles, not when the user acts

`renderer.shadowMap.enabled` is true while the sun is active, with `autoUpdate = false`. The rig
exposes `invalidate()`, which sets `shadowMap.needsUpdate = true`. The engine calls it after the
work that actually changes what casts has finished, not at the moment of the user action: at the
end of `load()` (after `fragments.core.update(true)`, `storeyMotion.apply`, `style.apply` and the
new `box`), inside `applyViewChange()` after `diffMode.refresh`, `loadLabels`, `style.apply` and
`dresser.dress` but before the frame hold is released for the fade, after `chooseStyle()` settles,
and after the storey-motion sweep settles. Visibility changes reach the tiles asynchronously, and
`model.tiles` fires no update event, so a request made at the user action can bake the pre-change
geometry and never refresh, and a request made after the fade starts can leave the first new frame
without its shadows. A tile that arrives later through `tiles.onItemSet` dirties the map as it is
marked, so camera-driven streaming cannot leave a wall or roof out of the shadows until the next
settle point.

The next draw consumes the request; every style consumes it in its own next frame, so this is one
extra depth pass after a change, not one per render call. The image's shadow map does not depend on
the camera, so camera moves and in-page view switches do not dirty it by themselves.

Alternative considered: leave `autoUpdate = true` while the sun is on. Simpler and always correct,
but it adds a shadow pass to every drawn frame, including idle frames and the animation loop; the
change-only model is cheap enough to keep. If the settle-point approach proves brittle in testing,
switching to `autoUpdate = true` is the fallback.

### 8. The setting lives in the store, the URL and one toolbar row

`ViewerState` gains `sun: number | null`; `null` is off. The engine reads `?sun=` at startup,
enables the sun when a non-empty finite value is present, clamps it to `[0, 1]`, rewrites the URL
to the clamped value, and removes an invalid value. Turning the switch on from `null` uses 0.5.
`0` is a real position (east), not "off": every check tests `!== null`, never truthiness, and
a unit test covers `?sun=0`. `writeParam("sun", …)` updates the URL without a reload and removes
the parameter when the sun is off. The initial store reset that a remounted viewer shares includes
`sun`, so a new viewer starts
from its own URL like every other mode.

The toolbar puts a **Sun** `ToolSwitch` and a horizontal `Slider` in the Model section, beside Style
and Ground. The slider has `min=0`, `max=1` and visible labels `E`, `S`, `W` at 0, 0.5 and 1;
its handle carries `aria-label` and an `aria-valuetext` naming the nearest of the three, and no
clock text. The switch and the slider handle have distinct ids (`sun` and `sun-slider`), and the
handle id is set through `handleHtmlProps`, as the storey slider does. `shortcuts.ts` gains an
`inSunSlider` fact so arrow keys on the focused slider adjust the sun and do not step the storey or
revision; `useViewerShortcuts.ts` maps it from `closest("#sun-slider")`. No keyboard shortcut is
added. The slider stays enabled in every style.

Alternative considered: a numeric time input or a two-handle arc. Rejected; the user asked for one
slider and an estimate by eye.

### 9. Determinism, snapshots and a test hook

The sun is a pure function of `u` and `northAngle`: no clock, no animation, no transition. With no
`?sun=`, the picture is today's. With `?sun=`, the rig is active before the first frame, so
`window.__elmsteadReady` remains sufficient. The shadow map itself is created by the same frame's
render; the effect styles therefore gate their old fake ground shade on the sun being enabled, not
on the map existing, so the first frame already drops the fake and draws the real shadow instead of
both. In snapshot mode the toolbar is hidden, so no Sun control is drawn, and `?sun=` still sets
the light.

A small test hook, `window.__elmsteadSun`, is added to `src/shared/viewer-hooks.ts`. It reports
whether the sun is active, its value, the fitted shadow bounds, and counts of casters and
receivers (and whether overlays are among them). Browser tests use it to assert the frustum, the
exclusion rules and readiness without reaching into the scene graph. It is a test-only view of
state the viewer already has, like `__elmsteadRenderInfo`.

## Risks / Trade-offs

- **Shadow acne and peter-panning on coplanar joints.** The model has door panels in openings and
  slabs on walls, and the materials carry polygon offsets. → Tune `normalBias` (small, 0.02–0.05 m)
  and keep near/far tight; check a close-up of a door and a window. Do not use a large `bias`.
- **Software WebGL in CI.** Snapshot and browser tests run on SwiftShader, and shadows add a depth
  pass. → Shadows are opt-in and off in default snapshots; measure with `scripts/bench-viewer.ts`;
  the map is 4096² where the device allows it and falls back to its `maxTextureSize`.
- **Glazing classification can drift.** → Classify from the shared style constants rather than
  material opacity, and test a known window with the sun on.
- **The shadow map can bake stale geometry.** Visibility changes settle asynchronously and the tile
  map fires no update event. → Dirty the map at the engine's settle points (decision 7) and as each
  streamed tile is marked; test a storey hide, a furniture toggle and a zoom that streams tiles.
- **A lost WebGL context is a pre-existing limit.** `docs/rendering.md:371-377` records that the
  viewer is blank in every style after a restored context, with `byteLength` errors, because
  Fragments releases the model's CPU-side geometry once uploaded; recovering it needs a Fragments or
  OBC change. The rig still re-applies `localClippingEnabled`, the shadow settings, the camera fit
  and a redraw on `webglcontextrestored`, so it is ready if that is fixed; this change does not claim
  the picture returns, and the spec has no such scenario.
- **The ambient restore must be exact.** OBC's ambient is 1.5, not the nominal 1. → Read the live
  values at activation and restore those same values on deactivate and dispose.
- **Transparency fades geometry but the depth pass ignores opacity.** With Transparency on, a faded
  element casts its full silhouette. → Accepted and specified; test that the picture still reads.
- **Diff highlights receive shadows and may read darker.** The ghost rule is clear; the accent colours
  on changed elements are lit. → Test the Diff picture with the sun on; if the accents no longer
  read, exclude highlighted materials from receiving shadows in Diff mode without changing the ghost
  rule. That is a visual tuning decision, not a spec change.
- **The effect styles' ground shadow is a screen-space overlay.** It reads the scene depth and the
  light's depth texture, so it shares the direct styles' shadow map and needs no second render of
  the scene. → Keep it outside the composer; the sketch's first frame must not contain both the old
  fake shade and the overlay, so the fake is gated on the sun being enabled.

## Open Questions

- The final elevation curve, colours and ambient level need visual tuning against rendered pictures;
  none of them changes the spec.
- Whether `npm run render` should later gain sun variants is deferred; `?sun=` already makes a
  variant expressible through the existing driver.
