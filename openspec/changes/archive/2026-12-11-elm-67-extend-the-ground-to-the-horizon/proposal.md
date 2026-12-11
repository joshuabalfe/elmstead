# Proposal

## Why

ELM-64 and ELM-66 made the ground the receiver of the sun's drawn shadow and sized it to the
longest shadow, but the ground still ends a finite distance past the building. From an orbit, a
street-level view or a snapshot the edge is visible: the terrain fades into the backdrop a few tens
of metres out, and beyond it there is no ground at all. A building does not stand on a disc. The
viewer should show ground to the horizon, so the site never appears to float on the background.

## What Changes

- The viewer draws a viewer-only horizon ground beyond the IFC's terrain slab: a flat ring at the
  same ground level, in the same colour and material, running from the slab's outer rectangle out
  to the horizon and held around the camera as well, so however far the view travels or rises the
  ground is still there in every direction. It is not model data and is never exported.
- The terrain's soft edge moves outward: the ground stays solid from the building to most of the
  horizon field and fades into the backdrop at its rim, instead of fading at the IFC slab's edge.
  The IFC slab's own edge no longer fades, so no seam shows where the two meet.
- The viewer's perspective camera far plane follows the horizon field, so the field is visible
  rather than clipped; the orthographic camera keeps its 20 km far plane, because its depth is the
  view direction, not the field's span. Both near planes are lowered: the perspective one to 0.1 m
  so a street-level eye sees the foreground ground, and the orthographic one behind the camera
  (−20 km) so a zoomed-out orbit view does not clip the ground on the viewer's side.
- The horizon field follows the **Ground** switch and is drawn in every style that draws the
  ground. `blueprint` and `?ground=0` draw none. The storey section sweep clips it exactly as it
  clips the slab.
- The terrain's alpha becomes one shared value, so the field and the slab fade together under
  **Transparency**; Fragments fades the slab with a copied material the field would not share.
- The sun's decal, coverage mask and shadow-camera fit are unchanged: the shadow never reaches the
  horizon field, and the fields are not exported.
- `docs/rendering.md`, `docs/ifc.md` and the ground spec state the horizon field instead of a fade
  at the IFC slab's margin.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ifc-viewer`: a new **Ground reaches the horizon** requirement; **Ground fades at its edge**
  moves its fade to that field's rim; **Ground switch** and **Ground belongs to no storey** say
  the field follows the ground.

## Impact

- `src/frontend/lib/ground-shape.ts` — a horizon-field geometry helper (the ring from the ground
  surface's outer rectangle to the horizon), unit-testable without a renderer.
- `src/frontend/scene/style.ts` — the horizon mesh, sharing the loaded terrain material so colour
  and every style patch match; one shared terrain-alpha uniform so Transparency fades both; the
  fade uniforms move to the horizon's rim; the field follows the eye and returns the far plane it
  needs.
- `src/frontend/scene/engine.ts` — the camera far and near planes, the per-frame camera follow, the
  load path's hide/show of the field, and the narrow view-state accessor the style reads (already
  on the scene context).
- `src/shared/viewer-hooks.ts` — the `__elmsteadHorizon` hook the browser tests read.
- No schema, model, IFC, plan or URL change: `groundSurface` and everything the IFC exports are
  untouched, and another IFC viewer still sees the same finite slab.
- Viewer pictures change wherever the ground is drawn; picture-comparison tests keep using
  `?ground=0`, where the horizon field is hidden too.
