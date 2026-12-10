# Proposal

## Why

The ground is cut away over a sunken slab (ELM-57), but the sun's ground shadow is still drawn
as if the ground were an unbroken plane. At Elmstead's rear patio the result is a shadow floating
at ground level over the excavation: at a low sun its edge runs straight across the pit and the
garden in one line, and it overpaints the real shadow that the shadow map already casts on the
patio floor. The shadow should fall on the surfaces that are actually there, and stop where the
ground stops.

## What Changes

- The direct styles' ground shadow decal (`ifc`, `plan`) is shaped by the model's ground surface —
  its outline and its holes — instead of being a full plane at the ground level.
- The effect styles' screen-space ground-shadow pass (`sketch`, `blueprint`) samples the ground's
  own shape — a coverage mask rasterized from the ground surface — so a point over a hole, or past
  the ground's edge, draws nothing; the existing depth test still hides ground behind the building.
- Real shadows keep falling wherever the style lights a surface: shell tiles already receive the
  shadow map, so the sunken floor and its walls darken under the building's shadow, and the
  ground's drawn shadow simply stops at the cut edge.
- `ifc`, `plan` and `sketch` gain true shadows on sunken surfaces. `blueprint` stays flat and
  unlit by its own contract, so over the excavation it shows no shadow at all rather than a
  ground-level one.
- Tests cover a sunken area: the ground shadow ends at the ground's edge, and the floor below is
  shadowed by the sun rather than by the ground receiver.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ifc-viewer`: the **Sun and shadows** requirement gains the rule that a ground cut away over a
  sunken area carries no drawn shadow, and that surfaces in the excavation take the sun's shadow
  directly.

## Impact

- `src/frontend/scene/sun.ts` — the ground decal's geometry comes from `groundSurface`, not a
  unit plane, and the rig builds the coverage mask the effect styles sample.
- `src/frontend/scene/post.ts` — the screen-space ground-shadow pass samples the coverage mask.
- `src/frontend/scene/engine.ts` — the sun rig is given the model's `GroundSurface` when the model
  loads or changes.
- `tests/viewer-sun.test.ts` (`browser-sun`) — new sunken-area assertions; existing sunlit
  pictures change only where the ground has a hole or an edge.
- No schema, model, IFC, dependency or URL change. Pictures with the sun on change wherever the
  ground surface has a hole — the whole building footprint and every sunken slab — and at the
  ground's outer edge, where the old full-plane decal spilled shadow past the faded terrain; the
  sun-off pictures are unchanged.
