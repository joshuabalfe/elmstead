# Design

## Context

See proposal.md for motivation and `specs/ifc-viewer/spec.md` for the required behaviour.

The sun rig (`src/frontend/scene/sun.ts`) hides OBC's directional light and lowers the ambient to
`0.65` while it is on, restoring both when it goes off. Hidden storeys cast through shadow-only
proxies (ELM-56), so a cutaway floor is correctly in the sun's shade — but with the direct light
blocked it receives only that ambient and reads almost black. The shell materials are ordinary
`MeshLambertMaterial`s, so any standard three light reaches every style.

## Goals / Non-Goals

**Goals:**

- Lift shaded interiors, especially under a hidden floor, without flattening the sun's contrast.
- One soft fill that is on exactly while the sun is on, with no shadows of its own.
- Keep the picture identical to today's when the sun is off.

**Non-Goals:**

- True global illumination, reflections or light probes.
- Changing the sun's colour, arc or shadow map.
- Separating the fill per style or per room.

## Decisions

### A hemisphere light, not a raised ambient

A `HemisphereLight` blends a sky colour (from above) and a ground colour (from below) by each
surface's normal. That reads as skylight plus a floor/ground bounce and gives shaded vertical and
horizontal faces different lifts, rather than raising every light-independent surface equally.
Raising `AMBIENT` was the cheaper alternative, but it lifts sunlit and shaded faces alike and
washes out the exterior more for the same interior gain.

### Intensity and colours

The fill is `1.2` with a neutral cool sky (`0xd8e3f0`) and a warm ground (`0x9a8b75`). Experiments
(one-storey `elmstead` top view, interior mean brightness, sun at 0.5):

| Fill                     | Interior mean | Note                             |
| ------------------------ | ------------- | -------------------------------- |
| none                     | 85            | too dark                         |
| 0.8, blue sky `0xbfd4ff` | 109           | brightness back, clear blue cast |
| 1.2, neutral sky         | 120           | chosen; no cast                  |
| 1.6                      | 129           | façades start to wash out        |

For reference, the same interior with the sun off (OBC's ambient 1.5) measures 184.

### On with the sun, in every style

The fill belongs to the sun rig: `activate()` shows it and `deactivate()` hides it, so no style or
switch has to know about it and the sun-off picture is untouched. Applying it in every style avoids
a look that changes when the style does; the styles all draw their lighting from the same materials,
and the effect passes only re-colour the result.

### No shadows, no receivers

A `HemisphereLight` cannot cast shadows and does not need to receive them. The sun's shadow map
stays the only shadow source, so hidden floors still shade the floor below and the sun/shade
boundary stays visible.

## Risks / Trade-offs

- **Flatter exterior** → the fill lifts shaded façades as well as interiors; `1.2` keeps the sun's
  side clearly brighter in the reference pictures, and the value is one constant to tune.
- **Style drift** → `plan`, `blueprint` and `sketch` pictures with the sun gain a little ambient
  lift. Their tests compare on/off and must keep passing; if a style needs a lower fill, the rig can
  read `host.style()` the way the decal already does.
- **Snapshots** → a snapshot with `?sun=` now includes the fill, deterministically; the no-sun
  snapshot is unchanged.
- **Ground colour** → the terrain's no-sun fade colour must stay; the fill is a light, so a faded
  ground that ignores lighting is unaffected. The existing ground-colour test verifies this.

## Open Questions

None.
