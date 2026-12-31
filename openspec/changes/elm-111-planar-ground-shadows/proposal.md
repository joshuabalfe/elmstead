# Proposal

## Why

The viewer's ground shadows are sampled from the sun's shadow map, a depth grid rendered from the sun's
point of view. At the sun's lowest positions and at high zoom a shadow-map texel covers many screen
pixels, so the ground shadow's silhouette shows the grid's steps — jagged, no matter how the samples
are filtered; blurring only trades the steps for a fuzzy edge. The ground is a single flat plane, so
its shadows can instead be obtained by projecting the casters onto that plane and rasterising them
directly: the silhouette is then the real geometry's straight edges, anti-aliased at screen or texture
resolution, and the ground shadow no longer depends on the shadow map at all.

## What Changes

- The sun rig projects every caster's triangles along the sun's direction onto the ground plane and
  rasterises them into a ground-shadow texture: a caster's shadow strength is its fade (1 for a solid
  caster; for a fading context model the lesser of the caster's and the ground's fade along its line),
  unioned across overlapping casters by a max blend, with multisampled anti-aliased edges.
- Both ground-shadow consumers sample that texture instead of the shadow map:
  - the Drawing styles' after-effect ground-shadow overlay (`scene/post.ts`), and
  - the direct styles' ground shadow decal (`scene/sun.ts`, `scene/style.ts` decal material).
- Caster rules are unchanged: glazing, external ground slabs, the Diff ghost and overlays do not cast;
  hidden storeys cast through their shadow-only proxies; the section plane clips casters; context
  models cast (fading models at their fade).
- The planar ground shadow fades out to nothing where its caster or the ground has faded out, and is
  hidden behind a fading model's translucent volume in the Drawing styles as before.
- The shadow map remains for non-ground receivers: sun-lit surfaces, context surfaces, plan floor
  fills and wall-on-wall shading; the ground decal and Drawing overlay no longer read it, so the
  overlay's PCF sampling and the shadow map's role in ground shadows are removed.
- Rendered once per sun/model/scene change like the shadow map (view-independent ground texture), not
  per frame.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ifc-viewer`: ground shadows are planar-projected from caster geometry instead of sampled from the
  shadow map, and fading context models' ground shadows follow both caster and ground fade.

## Impact

Viewer rendering only: `scene/sun.ts` (planar shadow pass and decal shader), `scene/post.ts`
(ground-shadow overlay shader and uniforms), `scene/style.ts` (if any decal/material patch hook),
`scene/effects/fade.ts` or shared fade helpers if reused, docs/rendering.md and viewer tests. No model,
schema, IFC, plan drawing or CLI changes.
