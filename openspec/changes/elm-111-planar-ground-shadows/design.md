# Design

## Context

See `proposal.md` — Why. Today the sun rig (`src/frontend/scene/sun.ts`) draws a directional-light shadow
map. Lit surface shaders, `contextShadowPatch`, `planFloorMaterial` and the caster-fade helpers sample it.
The ground-plane shadow is sampled from the same map by the post-processed overlay (`GROUND_SHADOW_SHADER`
in `scene/post.ts`; 16-tap PCF disk plus the caster-fade map and fade-line uniforms) and by the direct
styles' decal (`ShadowMaterial` patched in `scene/sun.ts`). The ground plane is flat at `groundY`, so
shadow-map texel size directly bounds the ground silhouette's quality.

## Goals / Non-Goals

**Goals:**

- Ground-plane shadows follow the casters' real edges, anti-aliased, with no shadow-map texel steps at
  any zoom or sun angle.
- Preserve the fade rules (caster and ground-point fade, early cut-off, ghost-volume hiding), the caster
  rules (excluded casters, hidden storeys, section plane, context exemption, below-ground exclusion), and
  the existing look of non-ground shadows.
- Low static-frame cost: project once per sun/scene change, not per frame; the overlay loses its PCF loop.
- Bounded, predictable memory and capability clamps when the device's limits are lower.

**Non-Goals:**

- Changing wall, roof, slab, excavation, context-surface or plan-floor shadow shading; the shadow map
  stays for those receivers.
- Changing the shadow map, its caster-fade map, lit shaders or `planFloorMaterial`.
- Making external ground slabs (grass, soil and paving slabs) planar receivers; they remain shadow-map
  receivers. The IFC ground (terrain) slab itself is the ground plane the projected shadow draws on.
- Replacing the shadow map for receivers other than the ground plane.

## Decisions

### Ground-space planar texture rendered on invalidation

The sun rig renders a ground-shadow texture into a render target covering the IFC `GroundSurface` plan
bounds. It is view-independent (camera orbits/zooms do not re-render it) and is updated when the sun,
shown model/revision, stacked layers, storey selection/section plane, Context/group visibility, Ground
switch, Furniture switch, covering visibility, ground surface or model geometry changes. Transparency and
a style switch between styles that draw the same coverings leave the casters unchanged, so they do not
re-project it; a style switch between covering-visible (`ifc`, Drawing styles) and covering-hidden
(`plan`, `blueprint`) styles does, because wall coverings cast while shown, and the engine invalidates when
`Style.coveringsDrawn()` changes. Furniture toggles invalidate after the storey restage, since furnishing
tiles change visibility in place without firing tile events.

A separate dirty flag guards this: the planar pass runs on the same `beforeDraw` hook as the caster-fade
map, independently of `fadeDirty`; public `invalidate()` (tiles, context/group visibility, ground surface,
storey selection, hidden proxies, Furniture restage) sets `planarDirty`, while `apply()` sets it only when
the sun value, north angle, ground level or model box changed. `SunInfo` exposes `planarShadow`,
`planarPasses` and `planarSize` so tests can assert camera moves, Transparency and same-caster style
switches do not increment the counter and sun/scene/ground/context/storey/layer/section/Furniture/covering
changes do. A hidden storey's proxy is rebuilt when its unit's item list changes (Furniture toggles), and
`buildProxies` invalidates only when a proxy is added, removed or replaced, so a style switch does not
re-project by accident. Ground bounds and holes, stacked layers and the resting section plane are part of
the same invalidation; the shadow map and fade map keep rendering for surface receivers.

### Bounds, resolution, format and anti-aliasing

- UV space is the ground surface's plan bounds in millimetres, `(minX, minY, maxX, maxY)` from
  `GroundSurface`, matching the existing ground coverage mask and decal. The exact forward mapping for a
  projected ground point `G` (scene metres) is
  `uv = ((G.x * 1000 - minX) / (maxX - minX), (-G.z * 1000 - minY) / (maxY - minY))`; the same formula
  is shared by the vertex shader, the overlay and the decal, with `-z` converting the scene's `z` to
  plan `y`. Texture row `v = 0` is the bottom of the target and corresponds to `minY`.
- Target resolution aims at 2 cm per world texel: `width = round(boundsWidthMm / 20)`,
  `height = round(boundsHeightMm / 20)`, each clamped to
  `[64, min(8192, maxTextureSize, MAX_RENDERBUFFER_SIZE)]`. Bounds are the context-inclusive
  `GroundSurface` with Context on and the smaller model-only surface with Context off. Elmstead with
  Context off (95.5 m × 74.9 m) gives 4776 × 3746; with Context on (192.2 m × 151.4 m) the long edge
  clamps to 8192 and gives 8192 × 7571 (~23.5 mm × 20.0 mm texels). At the closest viewer zoom the
  context-on texel is about 1.5–1.6 screen pixels, and multisampling plus linear sampling makes the edge
  smooth. (A viewer test at 7.6× zoom confirms a straight shadow edge, measured against a line; headless
  tests mirror the canvas antialias setting and run with `samples: 0`, so the anti-aliased 4-sample target
  was inspected in the real viewer's screenshots.)
- `samples = min(4, maxSamples)` while the canvas is antialiased, and 0 when it is not (the viewer's
  `?antialias=0` / test cheap-rendering setting), mirroring the composer's MSAA choice; this keeps
  headless SwiftShader tests at 1× cost and memory. `depthBuffer: false`, `stencilBuffer: false` (the
  pass does not use depth), `generateMipmaps: false`, `minFilter`/`magFilter: LinearFilter`. Format
  `RedFormat`, `UnsignedByteType`, `texture.colorSpace = NoColorSpace`; the pass writes a raw strength,
  not a tone-mapped colour, and sampling reads that raw value. Minification at far zoom-out is lower
  priority than the close-zoom edge; no mip chain is kept (documented trade-off).
- Memory: context-on 8192 × 7571 R8 at 4× MSAA is ~248 MB multisampled + ~62 MB resolve ≈ 310 MB while
  the sun is active; context-off is ~72 + ~18 ≈ 90 MB; with samples 0 (headless tests) ~62 MB. Allocated
  lazily, disposed on ground removal and `dispose()`/`deactivate()`, and recreated on `reapply()` after a
  context loss. Sizes and samples are clamped to `maxTextureSize`, `MAX_RENDERBUFFER_SIZE` and
  `maxSamples`; `SunInfo.planarSize` records the chosen values. Three does not report an incomplete
  multisampled target, so no runtime probe is added; the capability clamps are the fallback ladder, and
  the spec's anti-aliasing is by the device's multisampling where available.

### Oblique parallel projection with a ground-plane clip

A caster vertex `P` projects along the unit sun direction `s` (`s.y > 0`, from `sunDirection(value,
northAngle)`) onto `y = groundY`:
`G = P - s * (P.y - groundY) / s.y`. The vertex shader computes `G`, maps it to `uv` over the ground bounds
and outputs `gl_Position = vec4(uv * 2 - 1, 0, 1)`; depth test and depth write are off. The material is
`DoubleSide`, because the projection can flip a triangle's winding.

Geometry below `groundY` projects to the opposite side of the sun and would cast a spurious shadow; a
flat ground slab at the ground plane would project onto itself. The vertex shader also passes the raw
world position (interpolated linearly across the projected triangle, exactly matching the affine
projection's barycentric coordinates), and the fragment discards when `rawWorld.y <= groundY + 0.01`,
clipping straddling triangles at the ground plane and dropping ground-level plates and basements.
`InstancedMesh` casters apply their `instanceMatrix` before `modelMatrix` (vertex shader
`USE_INSTANCING`).

### MAX-blended strength and fade

Each caster material is cached by fade line (solid: strength 1) plus clipping state. Fade lines are in
plan millimetres and converted to scene metres as `from = (x/1000, -y/1000)`, `dir` the same, matching
`fadeLineScene` (scene z is minus plan y). The fragment writes the per-caster strength:

- solid caster: `1`;
- fading line: `f = min(casterFade, groundFade)`, where `casterFade` evaluates the model's fade at the
  raw world position and `groundFade` at the projected ground point along the same fade line; then
  `strength = f * smoothstep(0.3, 0.5, f)`. There is no eight-line cap: every fading material carries
  its own line, so a model straddling its fade line takes the darkest face at the ground point (MAX union
  of its faces). This is a deliberate direct-style picture change too: `ifc` and `plan` now share the
  ground fade and early cut-off the overlay had.

Overlapping projected triangles and different casters union with `THREE.CustomBlending` and
`THREE.MaxEquation` (`blendEquationAlpha` also MAX, all factors One) with the target cleared to 0, so
the darkest caster wins. The material is `transparent: true` with depth test/write off so three enables
custom blending. The renderer is asked for one `renderer.render(planarScene, camera)` with
`autoClear = true` and clear colour black; three resolves the multisampled target when the render target
is changed afterwards, before the texture is sampled. Renderer state (target, clear colour/alpha,
autoClear, shadowMap enabled/needsUpdate, global clipping planes) is saved and restored.

### Casters, wrappers, instancing and clipping

The caster scene mirrors the fade/scene shadow pass: walk `host.scene`, skip invisible objects, take
meshes with `castShadow` that pass the shadow camera's layers (so hidden-storey proxies on the proxy
layer are included), and build stand-in meshes sharing their geometry with the copied `matrixWorld`
and `frustumCulled = false`. `InstancedMesh` casters become `InstancedMesh` wrappers with the instance
matrix copied and the shader applies it. Caster-kind exclusion uses one predicate: glazing, ground,
grass, soil and terrain never cast, in `mark()` and in hidden-storey proxies (`skippedItems` now skips
external ground kinds too, so a hidden storey's ground/grass slab is not proxied); overlays, Diff ghosts
and the decal are already `castShadow = false`. A source material with `visible === false` (hidden
coverings, `?exterior=0`) maps to a discard material, as the shadow pass skips it.

Clipping is done in world space, so the pass needs no clipping chunks or view-space convention: a
shown-storey caster's material copies the source material's world-space section planes (up to
`MAX_PLANAR_CLIP_PLANES = 4`, updated every render because the sweep plane moves in place) and tests
`dot(rawWorld, normal) + constant < 0` in the fragment, with `clipIntersection` respected. Hidden-storey
proxies (`proxyMaterial`, no planes) and context materials (recognised by `CONTEXT_MATERIAL_PREFIX`;
their section planes are ignored) therefore keep their full silhouette when the sweep cuts their drawing,
matching the existing "Context casts shadows" requirement. Global clipping planes are cleared for the pass
as in the fade-map pass. The pass camera is the light's shadow camera, used only for layer selection and
shadow-camera updates. Material cache keys include the fade line, the clipping-plane array's identity,
clipIntersection and the context exemption, so two different plane arrays never share a material.
`InstancedMesh` wrappers support material arrays and share the source's `instanceMatrix` attribute instead
of copying it, so no per-pass instance buffer is left behind. A model leaving the sun rig's attachment
(including a resident base model reused as a Diff ghost) has its caster/receiver flags cleared.

### Ground shadow consumers

`SunShadow` now carries only what the overlay and decal need: the projected texture (via shared
uniforms), the ground mask and bounds, ground height, decal centre/radius/soft-edge fade and opacity;
the shadow-map fields (`map`, `matrix`, `mapSize`, `bias`, `radius`, `fadeMap`, `fadeLines`) are removed
from it. `shadowState()` is no longer gated on `light.shadow.map`.

- **Post-processed overlay** (`scene/post.ts`): drop the PCF loop, caster-fade map, fade-line uniforms and
  shadow-map matrices; sample the projected texture at the same `maskUv` already computed for the ground
  mask; keep the scene-depth hide, ghost-mask hide, ground mask check, decal edge fade and opacity.
  `dark = opacity * texture(tGroundShadow, maskUv).r * edge`.
- **Direct-style decal** (`scene/sun.ts`): its fragment computes the same plan UV from `vDecalWorld` and
  samples the projected texture; alpha is `opacity * shadow * radialFade`. `uGroundShadowOn` falls back to
  no shadow if the texture is not drawn yet.
- **Unchanged shadow-map receivers**: lit surface shaders, `contextShadowPatch`, `planFloorMaterial`,
  external ground slabs (terrain, ground, grass, soil, paving) and excavation surfaces keep sampling the
  shadow map; the shadow map (8192², its 16-tap PCF disk retained for surface/wall shadows) and its
  caster-fade map keep rendering as before.
- **Ground switch**: the engine passes `groundSurface` only while Ground is on and updates the sun rig
  when Ground is toggled, so no planar texture, decal or overlay shadow is drawn with the ground off. A
  section plane below the ground's surface clips the ground picture as before; the planar shadow stays
  masked by `GroundSurface` rather than a section plane under the ground (existing ground-decoration
  behaviour).
- **Requirements**: existing `ifc-viewer` shadow requirements continue to govern non-ground surface
  shadows; the added requirements govern the ground plane. ELM-103's active delta is aligned in this
  change; ELM-111 must merge before ELM-103 is archived.

## Risks / Trade-offs

- **Memory and SwiftShader cost**: ~310 MB extra while Context is on (~90 MB context-off; ~62 MB in
  headless tests with MSAA off via the canvas antialias setting); the planar pass rasterises all casters
  once per invalidation. `viewer-sun` runtime is measured; target sizes and samples are recorded in
  `SunInfo.planarSize`. No memory budget or framebuffer-completeness probe is added; the device capability
  clamps and the documented size are the fallback. Streamed tiles each call `invalidate()`, so a settling
  load can project more than once; the target is small enough for that to be a brief one-off cost.
- **Projection overdraw and degenerate triangles**: all triangles are flattened and double-sided; MAX
  union covers overlaps; vertical faces parallel to the sun collapse to lines and contribute nothing;
  below-ground and ground-plane geometry is clipped in the fragment.
- **Context clipping rule**: context materials are deliberately unclipped to keep their full silhouette
  under the section sweep; hidden-storey proxies likewise. If a context material's shadow is clipped by
  the shadow map elsewhere, the ground shadow still follows the spec's full-silhouette rule.
- **Texture bounds when ground is absent or changes**: no ground → no planar target and no ground shadow;
  a ground bounds change resizes/recreates the target; context-off shrink/grow updates bounds via
  `setGround`; degenerate bounds dispose the target and clear the on flag rather than leaving the old
  texture active; a lost context disposes and recreates it on `reapply()`.
- **Single-channel colour space**: the target is raw data (`NoColorSpace`); no tone mapping or sRGB
  conversion may be applied on write or sample. Verified by pixel checks against the expected strength.
- **Minification**: no mip chain; far zoom-out relies on 2 cm texels and linear sampling; the experiment
  targets close-zoom edge quality. A mip chain can be added later if far-out shimmering is seen.

## Migration Plan

Single viewer-internal change. Reverting the planar pass, decal shader, overlay shader and `SunShadow`
fields restores shadow-map ground shadows; no data or model migration.
