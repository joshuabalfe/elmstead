# Design

## Context

`groundSurface(model)` (`src/shared/geometry/ground.ts`) derives the ground for the IFC writer, the
viewer and (through `groundFootprint`) the sun's shadow receivers: the building's plan extent plus
`GROUND_MARGIN = 5000` mm on every side, less the holes over the building and sunken slabs. The
viewer's sun (`src/frontend/lib/sun.ts`) runs a stylised east → south → west arc whose elevation is
`20 + 40·sin(πu)` degrees: its lowest is 20°, so the longest shadow a building draws is its height
above the ground divided by `tan 20°` (about 2.75× the height). ELM-64 made the ground the shadow
receiver, so the fixed 5 m margin now clips that shadow mid-site.

The shared geometry can already reach every element's height: `storeyTops` (`src/shared/geometry/
extent.ts`) gives the tops of each storey's collections, dormers included, and `planeTop`
(`src/shared/geometry/roof.ts`) gives a roof plane's top surface above the storey floor. Roofs are
deliberately left out of `storeyTopMm`, which sizes the section plane; the ground needs them.

The plan (`src/shared/render/plan.ts`) does not draw the derived ground element — it draws slab and
room fills and a ground-level note — so a larger ground does not change plan pictures.

## Goals / Non-Goals

**Goals:**

- The ground extends far enough that the sun's shadow lands on it at every slider value, for every
  model, including the roof ridge's shadow.
- The IFC ground, the viewer's ground, and the sun's decal and coverage mask all follow the same
  derived surface.
- Holes over the building and sunken slabs are unchanged.
- The derivation is deterministic and stated once.

**Non-Goals:**

- A directional margin or a margin that follows the sun's current position: the IFC ground is
  model data and must not depend on a viewer setting.
- Schema, model or URL changes.
- Changing the viewer's edge fade, the decal's soft edge, or the shadow camera fit.
- Changing plan pictures.

## Decisions

**1. The margin is derived from the building's height above the ground.**
`groundMargin(model) = max(GROUND_MARGIN, ceil(height / tan(20°)) + SHADOW_FADE_MARGIN)`, where
`height` is the tallest point above `groundLevel` (0 when omitted). The 5 m floor keeps small
buildings' site unchanged, and the fade margin keeps the decal's soft edge (which begins where the
farthest shadow ends and lasts 2 m) on the ground rather than past it.

Alternatives considered: a larger fixed margin (say 25 m) fails for any building taller than about
9 m; extending only the viewer's shadow receiver paints the shadow on the backdrop beyond the
terrain, which is the behaviour this change removes and which the user asked to replace by
extending the ground.

**2. The sun's 20° floor and the fade margin live once, in shared geometry.**
A new `src/shared/geometry/sun.ts` exports `SHADOW_MIN_ELEVATION = 20` and
`SHADOW_FADE_MARGIN_MM = 2000`. The viewer's arc reads the floor
(`sunElevation = SHADOW_MIN_ELEVATION + 40·sin(πu)`) and the sun rig's `DECAL_MARGIN` reads the
fade margin. The frontend already imports shared geometry, so no boundary changes; a unit test
holds the arc's lowest elevation to the constant.

**3. The height includes roof planes and dormers.**
`buildingTopMm(model)` takes the maximum of each storey's `storeyTopMm` (walls, slabs, stairs,
roofs' dormers and everything else the extents table covers) and `storey.elevation + planeTop(p)`
for every roof plane, less `groundLevel`. The ridge is the building's highest point and casts the
longest shadow, so leaving roofs out would clip exactly the shadow this change exists to keep.

**4. The margin is a whole number of millimetres, rounded up.**
The IFC ground's coordinates are integers; `Math.ceil` keeps the rule deterministic and never
short. Tests pin a tall building's margin and a low one's 5 m floor.

**5. The coverage mask follows the larger ground and may need more texels.**
The mask is 512² over the ground's bounds. A taller model's ground spans more metres, so the cut
edge's texel grows; the sunken-area pictures and tests are checked and the resolution is raised
(e.g. to 1024²) only if the edge looks stepped. The mask rasterizer is cheap and rebuilds per
model either way.

## Risks / Trade-offs

- **Tall buildings get a large terrain.** A 30 m building asks for an 84 m margin; the ground is a
  single rectangle with holes, so the cost is coordinates, not geometry, but the terrain's plan
  footprint grows well beyond the site. Accepted: it is what covering the sun's shadow means.
- **The IFC's terrain changes for every model.** The ground element is larger, so IFC outputs,
  their tests, and any external consumer see a bigger site. The specs and `docs/ifc.md` state the
  rule.
- **The viewer's ground fade moves outward.** The fade spans the whole margin, so the visible
  terrain edge recedes; pictures at the site's edge change, which is the point.
- **Mask edge resolution.** Coarser texels on the cut edge could show a stepped shadow edge; the
  step is checked against the sunken fixture and the resolution raised if it shows.
