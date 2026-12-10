# Design

## Context

The sun rig (`src/frontend/scene/sun.ts`, ELM-55) draws its shadows in two halves:

- The direct styles (`ifc`, `plan`) put a `THREE.ShadowMaterial` decal on the ground. It is a unit
  `PlaneGeometry`, scaled to the shadow field and placed at `groundY + 0.005`, and it darkens by
  `opacity * (1 - getShadowMask())` wherever the light's depth texture says shadow.
- The effect styles (`blueprint`, `sketch`) draw a full-screen overlay after the composer
  (`src/frontend/scene/post.ts`, `GROUND_SHADOW_SHADER`). It reconstructs where each view ray
  crosses `y = groundY` and darkens that point from the shadow map.

Shell tiles are already flagged `receiveShadow = true` on attach (`sun.ts` `mark()`), so lit
surfaces — walls, doors, the patio slab — take the sun's shadow map directly. The ground itself
never does: `ifc` and `plan` replace its lit result with OBC's no-sun formula, `sketch` flattens
it to a wash (`effects/sketch.ts`), and `blueprint` hides the terrain material and draws its own
ground. The drawn decal is the only way the ground's shadow can show, in every style.

ELM-57 made `groundSurface(model)` (`src/shared/geometry/ground.ts`) return the ground as polygons
whose first ring is the outline and whose other rings are holes, with a hole over every sunken
slab. The IFC writer and the drawn ground mesh use it; neither shadow receiver does, so both paint
the ground-level shadow across the excavation and over the real shadow on the patio floor.

The engine's `load()` (`src/frontend/scene/engine.ts`) already has the `BuildingModel` JSON and
calls `sunRig.fit(box)` then `sunRig.attach(model)`; the rig has no route to the model itself and
`SunHost` exposes only the ground's height.

## Goals / Non-Goals

**Goals:**

- The drawn ground shadow covers exactly the ground: it ends at the edge of an excavation and at
  the ground's outer edge.
- Surfaces inside the excavation take the sun's shadow directly, through the existing
  `receiveShadow` flags, wherever the style lights them (`ifc`, `plan`, `sketch`).
- Everywhere the ground is unbroken, and every sun-off picture, stays as it is.
- The result stays deterministic: no clock, no randomness.

**Non-Goals:**

- Lighting `blueprint`. It stays flat and unlit by its own contract, so the excavation shows no
  shadow there at all; the ground shadow simply stops at the cut.
- Changing the terrain's unlit treatment, the shadow map size, the sun's arc, or the URL.
- Schema, model or IFC changes.
- Changing what casts shadows; only where the drawn ground shadow is allowed to appear.

## Decisions

**1. The decal is built from the ground surface's polygons, in world coordinates.**
`groundSurface(model).polygons` is the same derivation the IFC ground and the drawn mesh use, so
the decal cannot disagree with the ground it shades. Each polygon is `[outline, ...holes]`, the
shape the IFC writer already destructures (`src/backend/ifc/writer.ts:515-518`). For each ring,
build fresh `THREE.Vector2` arrays whose points are `(xMm / 1000, yMm / 1000)`; `ShapeUtils
.triangulateShape` mutates the arrays it is given (`removeDupEndPts`), and its returned indices
address the concatenated outline-plus-holes list, so index into `[...outline, ...holes]` built
from the same arrays that were passed. The plan's own floor fills are a reference only for the
call itself (`src/frontend/scene/overlay.ts:207`); they pass an empty hole list and work in
plan-SVG pixels, so neither their hole handling nor their transform applies here.

Write the vertices straight into world space: `(x / 1000, 0, -y / 1000)`, because plan +y runs
along −z (the engine's own plan bounds use the same mapping, `engine.ts` `computeShownBox`). Give
every vertex the normal `(0, 1, 0)`, so the shadow map's `normalBias` still offsets the decal like
the old plane's up-facing normal did. The mesh then needs identity rotation, unit scale and
position `(0, groundY + 0.005, 0)` — the old `placeDecal` rotation, scale and centre placement
belong to the unit plane and are removed. `placeDecal` keeps only the shader uniforms: the world
centre, radius and fade are already in world space and still size the soft edge and the shadow
camera.

The rig gains `setGround(surface: GroundSurface | null)`. The engine calls it in `load()` with
`groundSurface(json)` after the model box is known and before `fit(box)` (which may `apply()`),
and with `null` when the JSON or the surface is missing. Replacing it disposes the previous
geometry and mask; `null` hides the decal and makes the mask empty.

Alternatives considered: a mask texture for the direct styles, or sampling ground depth in the
decal's shader. Both add a second source of truth for the same polygons; geometry is the natural
receiver and costs one triangulation per model.

**2. The screen-space pass reads the ground's shape, not the scene depth.**
Depth alone cannot answer "is this ground point over a hole?". The hole may show the background
(`depth == 1`), a hidden storey's absence, `?ground=0`, or a section-clipped terrain, and
`blueprint` hides the terrain material outright; a "reject anything behind the ground plane" test
would also reject every cleared background pixel and delete blueprint's whole ground shadow.
Instead the rig rasterizes the same polygons into a small coverage mask once per model and passes
it through `SunShadow`: a one-channel `DataTexture` at a fixed resolution (512²) over the ground's
plan bounds, filled with an even-odd scanline rasterization so holes stay empty. The rasterizer is
a pure function in `src/frontend/lib/`, unit-tested with a square and a hole.

The shader keeps the existing depth test (reject a ground point whose visible surface is in front
of it, guarded by `depth < 1.0`), then converts the reconstructed ground point to plan
millimetres, samples the mask with nearest filtering, and draws nothing where the mask is 0. A
point outside the mask's bounds is also 0, so the shadow stops at the ground's outer edge as well
as at an excavation.

Alternatives considered: point-in-polygon in GLSL over every ring (many vertices, holes, and
per-fragment cost); a depth pre-pass of the ground alone (an extra target and draw). The mask is
one small texture, deterministic, and reuses the polygons the decal already needs.

**3. Real shadows on the excavation need no lighting change.**
`mark()` already sets `receiveShadow = true` on every shell tile, and the shadow camera covers the
whole model. The patio slab and pit walls therefore darken under the building's shadow as soon as
the drawn decal stops overpainting them. `ifc` and `plan` keep their lit surfaces; `sketch` feeds
that lit picture into its washes; `blueprint` has no lighting, so its excavation shows no shadow
and the drawn ground shadow simply stops at the cut. No new reception flags, lights or shader
defines are needed.

**4. The decal and the mask stay independent of the `?ground=0` switch.**
Both are derived from the model's ground surface, not from the drawn IFC ground, exactly as today;
hiding the ground element does not remove the shadow field. The mask is what lets `blueprint`,
which already draws its own ground with the terrain hidden, keep its ground shadow where ground
would be.

## Risks / Trade-offs

- **Mask resolution.** 512² over the ground extent quantizes the cut edge to roughly 5 cm on a
  30 m site; the shadow edge can look slightly stepped against the hole. The tests sample
  regions, and the resolution can rise if the pictures need it.
- **Shadow acne or peter-panning on the pit's near-vertical walls.** They receive the map at
  grazing angles now that they are unoccluded. The existing `normalBias` is tuned against the
  ground; the sun tests must look at the pit walls and the bias adjusted only if the picture
  needs it.
- **The decal loses its plane normal.** The new geometry carries `(0, 1, 0)` normals so
  `normalBias` behaves as before; a test picture that shows acne where walls meet the ground would
  mean the normal attribute is missing or wrong.
- **`sketch` feeds the shadow through its wash.** The pit's real shadow will appear as a darker
  wash, which is the intended behaviour but a visible change, and its hatch thresholds may jump at
  the shadow edge. Tune or accept against the sketch tests.
- **Geometry and mask rebuild on every model change.** One triangulation and one rasterization per
  load, revision or rebuild; both are disposed when replaced and with the rig.
- **No ground, no shadow.** A model with no ground surface hides the decal and empties the mask,
  rather than drawing on a guessed plane.
