# Proposal

## Why

ELM-64 made the ground the receiver of the sun's drawn shadow. The ground reaches only a fixed 5 m
past the building's plan extent, but at the ends of the sun's arc (20° above the horizon) a
building casts a shadow about `height / tan(20°)` — roughly 2.75× its height above the ground, far
more than 5 m for any two-storey building. The shadow is cut at an invisible terrain boundary
mid-site, and beyond it there is only the style's backdrop grid, so the shadow appears to stop
short. The ground should cover the longest shadow the viewer can draw.

## What Changes

- The ground's margin past the building's plan extent becomes derived from the model's height:
  `max(5 m, ceil(height / tan(20°)) + 2 m)`, where `height` is the tallest point above the ground
  level, roofs included, and 20° is the lowest the viewer's sun goes.
- The 20° floor moves to a shared constant that both the ground derivation and the viewer's sun
  arc read, so the terrain and the light cannot drift apart.
- The IFC's `TERRAIN`, the viewer's ground mesh, and the sun's shadow receivers (which follow the
  ground surface) all grow with the margin. Holes over the building and sunken slabs are unchanged.
- The ground's edge fade still starts at the building and reaches transparency at the new edge;
  the viewer's sun decal and coverage mask follow the larger surface.
- `docs/ifc.md` and `docs/rendering.md` and the two ground specs state the derived margin instead
  of a fixed 5 m.
- No schema, model or URL change; every model's IFC terrain and the viewer's site edges change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ifc-export`: the **Derived ground** requirement's fixed 5 m margin becomes a margin derived
  from the building's height and the sun's lowest elevation.
- `ifc-viewer`: the **Ground in the viewer** requirement gains the same derived margin, and its
  scenarios name 5 m only as the floor.

## Impact

- `src/shared/geometry/ground.ts` — the margin becomes a function of the model and gains
  `buildingTopMm`, the tallest point including roof planes and shed dormer roofs (built from
  `storeyTops` in `extent.ts` and `planeTop`/`dormerTop` in the roof and dormer helpers).
- `src/frontend/lib/sun.ts` — the arc's 20° floor comes from the shared constant.
- IFC output: every model's `TERRAIN` is larger; `ground-ifc` and Elmstead's IFC tests move.
- Viewer: the ground mesh, the sun decal and the coverage mask grow; `viewer-ground` bounds tests
  move, and the sunken-area sun tests still pass.
- The plan does not draw the derived ground, so plan pictures are unchanged.
- The coverage mask's 512² grid spans more ground; its edge resolution is checked and raised only
  if the cut looks stepped.
