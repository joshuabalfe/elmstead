# Design

## Context

See `proposal.md` — Why. Today the sun rig (`src/frontend/scene/sun.ts`) draws the sun's shadow map with
three.js's directional-light shadow pass. Shadows on surfaces are sampled from it by three's lit
shaders and by `contextShadowPatch` / `planFloorMaterial`; the ground shadow is sampled from the same map
by the Drawing styles' after-effect overlay (`GROUND_SHADOW_SHADER` in `scene/post.ts`, with a 16-tap
PCF disk and the caster-fade map) and by the direct styles' ground decal (`ShadowMaterial` patched in
`scene/sun.ts`). The ground is one plane at `groundY`, and the overlay only ever shades that plane, so
shadow-map texel size directly bounds the ground silhouette's quality.

## Goals / Non-Goals

**Goals:**
- Draw ground shadows from the casters' projected triangles, giving straight anti-aliased edges at any
  zoom and sun angle, without shadow-map texels.
- Keep the existing fade rules: caster fade and ground fade, cutoff before the model's last trace, and
  no shadow through a fading model's volume in the Drawing styles.
- Keep static-frame cost low: project once per sun/scene change, not per frame; the overlay loses its
  16-tap PCF loop.
- Keep the shadow map for shadows on surfaces (walls, context surfaces, plan floor fills).

**Non-Goals:**
- Changing wall/surface shadows or the shadow map itself.
- Removing the shadow map or its fade map.
- Replacing the fade map with a glyph.

## Decisions

### Reuse a ground-space planar shadow texture, not a screen-space pass

The sun rig renders a new ground-shadow texture once whenever the shadow map is invalidated (sun,
model/revision, storey, context, ground, section). It covers the `GroundSurface` plan bounds and is
view-independent, so orbiting/zooming keeps it. A screen-space pass per frame would need to re-project
every caster on every camera move. The texture is sampled by both the Drawing overlay (using the
existing ground-mask UV) and the direct-style decal (using world xz), so both styles get the same crisp
shadow.

### Oblique parallel projection into the ground bounds

A caster vertex `P` projects along the sun direction `s` (unit, `s.y > 0`) onto `y = groundY`:
`G = P - s * (P.y - groundY) / s.y`. A planar material's vertex shader computes `G`, converts it to
texture UV over the ground bounds, and outputs it directly as clip position (depth unused, depth test
off). It is double-sided because projection can flip triangle winding. A fragment outputs its shadow
strength; overlapping projected triangles union by a `MAX` blend (WebGL2 `MaxEquation`), cleared to 0.

### Fade baked into the projected fragment

Each caster material is cached per fade line (solid: strength 1). For a fading line, the fragment
computes the caster fade at the raw world position and the ground fade at the projected ground point,
takes `min`, applies the same `smoothstep(0.3, 0.5, f)` cutoff as the overlay's fade logic, and writes
that as the shadow strength. Baked into the texture, the overlay needs no fade-line maths or caster-fade
map; a solid caster's shadow is left whole.

### Resolution and anti-aliasing

The projected texture is single-channel (RedFormat, UnsignedByte) at `8192²` (clamped to the device's
`maxTextureSize`), with 4× MSAA, linear filtering and clamp to edge. Rasterisation at that resolution
gives sub-texel coverage and straight edges; at the ground's extents one texel is ~1–2 screen pixels at
the highest zoom, and MSAA plus linear filtering anti-aliases the silhouette. If a single-channel
multisampled target is incomplete on a device, fall back to RGBA8 without MSAA at the same edge.

### Clipping and caster selection

Casters are collected the same way as the fade/scene shadow pass: visible meshes with `castShadow`
true that pass the shadow camera's layers (including hidden-storey proxies on the proxy layer), with
their world matrices. Glazing/ground/diff ghost/overlays are already `castShadow = false`. Section
clipping mirrors the shadow pass: the material includes three's clipping chunks, `clipping: true`, the
source material's `clippingPlanes` when it clips shadows, and the pass runs with global clipping planes
cleared; `vClipPosition` is computed from the raw world position in the view space of the render
camera so the local planes clip the caster before projection.

### Ground shadow as the sun rig's product

`SunShadow` carries the projected texture and its bounds instead of `map`, `matrix`, `mapSize`, `bias`,
`radius`, `fadeMap` and `fadeLines`. `post.ts` drops the PCF loop, caster-fade sampling, fade-line
uniforms and shadow-map uniforms from its overlay; it keeps the depth/ghost-mask hides, ground mask,
decal edge fade and opacity. The direct-style decal shader samples the projected texture at the
decal's world xz instead of `getShadowMask()`; the plan floor material and lit surface shaders keep
the shadow map.

## Risks / Trade-offs

- **Memory**: an 8192² R8 MSAA target is ~320 MB internal (4 samples + resolve) while the 8192² shadow
  map is ~512 MB. Mitigation: single-channel R8, only allocated while the sun is active and ground
  exists; clamped to device limits; fallback to 4096 if allocation is incomplete. Memory was accepted
  as a trade for crisp edges; static-frame runtime is unchanged or lower (no PCF loop).
- **Projected triangle count / overdraw**: low sun projects all casters over the ground texture once
  per invalidation; this is a raster pass similar to the shadow-map pass, and both are skipped on
  static frames. Hidden storey proxies and context tiles are included in both.
- **Open surfaces with no depth**: projecting every triangle flattened to the ground can produce
  overlapping coverage; MAX blend unions it, which is the true shadow footprint of the geometry set.
- **Section clipping**: local clipping planes must be tested to match the shadow map cut; the pass
  copies source material clipping settings.
- **Zero-area / degenerate projected triangles**: vertical faces parallel to the sun project to lines
  or vanish; the remaining triangles of a closed volume still cover its footprint.

## Migration Plan

Single viewer-internal change; no data migration. The shadow map and all surface-shadow code paths
remain, so rollback is reverting the sun rig's planar pass and restoring the overlay/decal shadow-map
sampling.
