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
surfaces — walls, doors, the patio slab — take the sun's shadow map directly. The terrain alone
is excluded from lighting: its style patch replaces the lit result with OBC's no-sun formula, so
the drawn decal is the only way its shadow can show.

ELM-57 made `groundSurface(model)` (`src/shared/geometry/ground.ts`) return the ground as polygons
whose first ring is the outline and whose other rings are holes, with a hole over every sunken
slab. The IFC writer and the drawn ground mesh use it; neither shadow receiver does, so both paint
the ground-level shadow across the excavation and over the real shadow on the patio floor.

## Goals / Non-Goals

**Goals:**

- The drawn ground shadow covers exactly the ground: it ends at the edge of an excavation.
- Surfaces inside the excavation take the sun's shadow directly, through the existing
  `receiveShadow` flags, wherever the style lights them (`ifc`, `plan`, `sketch`).
- Everywhere the ground is unbroken, and every sun-off picture, stays as it is.
- The result stays deterministic: no clock, no randomness.

**Non-Goals:**

- Lighting `blueprint`. It stays flat and unlit by its own contract, so the excavation shows no
  shadow there at all; the ground shadow simply stops at the cut.
- Changing the terrain's unlit treatment, the shadow map size, the sun's arc, or the URL.
- Schema, model or IFC changes.
- Letting the excavation cast its own shadow onto the ground beyond it (the patio slab is already
  a caster through its tile; this change does not alter casting).

## Decisions

**1. The decal is built from the ground surface's polygons.**
`groundSurface(model).polygons` is the same derivation the IFC ground and the drawn mesh use, holes
included, so the decal cannot disagree with the ground it shades. The polygons are triangulated the
way the plan's floor fills already are (`src/frontend/scene/overlay.ts:203-209`: outline plus holes
through `THREE.ShapeUtils.triangulateShape`), mapped from plan millimetres to scene metres with the
same bounds transform, and the old geometry is disposed when the model changes. The decal's world
position and its radial fade stay as they are: the shader's `uDecalCentre`, `uDecalRadius` and
`uDecalFade` are already in world space and do not depend on the mesh being a rectangle.

Alternatives considered: a mask texture of the ground, or sampling ground depth in the decal's
shader. Both add a second source of truth and a texture or extra pass; the polygons are already
computed for the IFC and cost one geometry rebuild per model.

**2. The screen-space pass draws only on the ground plane.**
The pass already reconstructs the ground point and rejects a fragment when the visible pixel is in
front of it. It gains the converse: reject when the pixel is behind the ground point by more than a
small tolerance, which is what a sunken floor is. The tolerance matches the pass's existing 0.02 m,
so the shadow stays on surfaces at the ground level and stops at the edge, and the real shadow on
the sunken floor — computed by the shadow map in the style's own lighting — remains the shadow seen
there. A pixel at the ground itself passes both halves.

Alternative considered: giving the two effect styles a second depth buffer of the ground alone.
Rejected; one distance comparison reuses what the pass already computes.

**3. Real shadows on the excavation need no lighting change.**
`mark()` already sets `receiveShadow = true` on every shell tile, and the shadow camera covers the
whole model. The patio slab and pit walls therefore darken under the building's shadow as soon as
the drawn decal stops overpainting them. No new reception flags, lights or shader defines are
needed; the change only removes the wrong shadow and lets the right one show.

**4. The decal stays independent of the `?ground=0` switch.**
The shadow is derived from the model's ground surface, not from the drawn IFC ground, exactly as
today; hiding the ground element does not remove the shadow field. Deciding otherwise would change
an existing behaviour the proposal does not ask for.

## Risks / Trade-offs

- **Shadow acne or peter-panning on the pit's near-vertical walls.** They receive the map at
  grazing angles now that they are unoccluded. The existing `normalBias` is tuned against the
  ground; the sun tests must look at the pit walls and the bias adjusted only if the picture
  needs it.
- **The 0.02 m tolerance at the cut edge.** At grazing angles an antialiased edge pixel can sit
  just outside the tolerance, leaving a one-pixel shadow fringe. Acceptable if it is not visible;
  the tests compare regions, not single pixels.
- **`sketch` feeds the shadow through its wash.** The pit's real shadow will appear as a darker
  wash, which is the intended behaviour but a visible change, and its hatch thresholds may jump at
  the shadow edge. Tune or accept against the sketch tests.
- **Geometry rebuild on every model change.** One triangulation per load, revision or rebuild,
  disposed with the rig; measured by the existing load-count tests.
- **No ground, no decal.** A model with no ground surface leaves nothing for the decal to lie on;
  the shadow is omitted rather than drawn on a guessed plane.
