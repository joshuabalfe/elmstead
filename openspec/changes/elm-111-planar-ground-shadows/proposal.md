# Proposal

## Why

The viewer's ground shadows are sampled from the sun's shadow map, a depth grid rendered from the sun's
point of view. At the sun's lowest positions and at high zoom one shadow-map texel covers several screen
pixels, so the ground shadow's silhouette shows the grid's steps — jagged, and blurring the samples only
trades the steps for a fuzzy edge. The ground plane is flat, so its shadow can instead be obtained by
projecting the casters' triangles along the sun's direction onto that plane and rasterising them: the
silhouette then follows the geometry's own straight and curved edges, anti-aliased, at any zoom, and
the ground shadow no longer depends on the shadow map.

## What Changes

- The sun rig projects every caster's triangles along the sun's direction onto the ground plane at
  `groundY` and rasterises them into a ground-shadow texture, anti-aliased by multisampling. A caster's
  shadow strength is 1 for a solid caster; for a fading context model it follows the lesser of the
  model's remaining opacity at the casting point and at the ground point along its fade line, with the
  same early cut-off as the other fade effects; overlapping casters union by taking the darkest.
- Both ground-plane shadow consumers sample that texture instead of the shadow map:
  - the Drawing styles' and `blueprint`'s after-effect ground-shadow overlay (`scene/post.ts`), and
  - the `ifc` and `plan` ground shadow decal (`scene/sun.ts`).
- Direct styles now share the fading rule the overlay had: a fading model's ground shadow thins on
  faded ground and goes out before the model's last trace in `ifc` and `plan` too. The overlay's
  previous eight-fade-line limit is gone: every fading material carries its own fade line.
- Hidden-storey proxies no longer include external ground items (ground, grass, soil, terrain), so a
  hidden storey's ground never casts; covering visibility and instanced casters are honoured too, and
  a model leaving the scene has its caster flags cleared so a resident base reused as a Diff ghost
  does not cast.
- The projected ground shadow covers the IFC `GroundSurface` at the ground plane (holes kept clear);
  the horizon field is not a shadow receiver. External ground slabs (grass, soil, paving), sunken
  excavation surfaces, context surfaces including flat ground plates, plan floor fills and all
  wall/roof shading keep the shadow map, as do the shadow map's fade and opacity rules for them.
- Caster rules for the ground shadow match the existing shadows: glazing, external ground, the Diff
  ghost (including a resident base model reused as a ghost) and overlays do not cast; Transparency
  does not change casters; Furniture and wall coverings cast while shown; hidden storeys and the Roof
  notch cast their full silhouette, and a hidden storey's proxy is rebuilt when its items change;
  a shown storey cut by the resting section plane casts none from its cut-away part; context models
  (no storey) keep casting their full silhouette under the sweep; geometry below the ground plane
  casts nothing.
- The drawing is updated on every sun, model/revision, stacked-layer, storey/section, Context/group,
  Furniture, Ground or covering-visibility change, and not on camera-only changes, Transparency, or a
  style switch between styles that draw the same coverings.
- `openspec/changes/elm-103-fade-out-terrace/`'s active delta is aligned: a fading context model casts
  a fading shadow rather than casting none, matching the implemented fade-shadow behaviour.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ifc-viewer`: ground-plane shadows follow the casters' geometry without shadow-map texel steps, with
  planar caster rules, fading ground shadows, ghost-volume hiding, and updates on change.

## Impact

Viewer rendering only: new `scene/planar-shadow.ts` (projection and fade maths, shaders, resolution),
`scene/sun.ts` (projected ground-shadow pass, decal shader, SunShadow/SunInfo), `scene/post.ts`
(ground-shadow overlay), `scene/engine.ts` (Ground switch passes the ground to the sun rig),
`shared/viewer-hooks.ts` (SunInfo test fields), `docs/rendering.md`, unit and viewer tests, and the
ELM-103 active delta. No model, schema, IFC, plan-drawing or CLI changes. The projected texture adds
GPU memory while the sun is active: for Elmstead with Context on, 8192 × 7571 at 4× MSAA is about
310 MB (about 90 MB with Context off; headless tests turn MSAA off via the viewer's antialias setting,
so about 62 MB). Accepted to remove ground-shadow jaggies; static-frame sampling cost drops (the
overlay replaces a 16-tap PCF loop with one texture sample).

Existing `ifc-viewer` shadow requirements continue to govern non-ground surface shadows; the new
requirements govern the planar ground shadow. ELM-103's active delta is aligned here, and ELM-111
must merge before ELM-103 is archived.
