# Design

## Context

See proposal.md for the motivation and specs/ifc-viewer/spec.md for the required behaviour.

The `ifc` style's grid is OBC's `SimpleGrid`: a plane mesh that follows the camera in plan and a
fragment shader that draws two lattice levels with `fwidth`-based antialiasing and a distance fade
(`node_modules/@thatopen/components`, `SimpleGrid`). Being a plane in the scene, it is depth-tested,
converges to the horizon and cannot be talked out of the ground.

The `blueprint` style has no grid in the scene. Its composite pass (`effects/blueprint-pass.ts`)
draws paper wherever the G-buffer found no geometry and, in `paper()`, ray-casts each pixel onto the
ground plane and draws the drafting grid analytically. A `FrameTracker` in `effects/blueprint.ts`
hands it the ground height, a "focus" point where the view meets the ground, a fade radius and the
middle of the building. Three parts of that, plus the upright grid they feed, produce the artefacts:

1. `onGround = smoothstep(0.02, 0.14, -ray.y)` switches the ground grid off as the view lowers.
2. `gridLevel` culls a whole level by `cell / max(fwidth)` — the worst of the two screen axes — so an
   oblique view loses the level even where one family of lines is still well spaced.
3. The grid fades by distance from the focus point over a radius derived from the view, so zooming
   in cuts the grid off partway across the picture.
4. A second grid on an upright plane through the building's centre, facing the camera's heading,
   cross-fades in as the ground grid fades out. It is screen-parallel, unrelated to the floor, and
   fills the frame at low angles.

The user chose to drop the upright grid: the grid is the ground's, as in the `ifc` style.

## Goals / Non-Goals

**Goals:**

- The blueprint's grid behaves like the `ifc` grid at every camera height, angle and zoom: lines on
  the ground, converging to the horizon, seen from above only.
- Remove the upright grid and every piece of machinery that exists only to serve it.
- Keep the blueprint's drafting look: four metre levels (0.2, 1, 5, 25 m), the `GRID` colour, and
  the level-dependent widths.
- Deterministic, a pure function of the camera and the screen.

**Non-Goals:**

- Putting a grid mesh in the scene. The paper is drawn in screen space where no geometry was drawn;
  a mesh would need a G-buffer class, a copy of the paper shading in the mesh, exclusions in the
  edge detector and a scene-object lifecycle, to reproduce what the ray cast already does exactly.
- A distance fade or a finite extent. The grid dissolves at the horizon because each family of
  lines approaches the pixel size, not because it reaches a radius.
- Any change to the paper, the fills, the line-work, the `ifc` grid or the rendered PNGs.
- Occluding the grid with geometry, or being occluded by it: as today, it exists only on paper
  pixels, which is where the ground is visible.

## Decisions

### The ground grid is drawn where the ray goes down

`paper()` keeps its ray-plane intersection and draws the grid when the ray points down
(`dir.y < 0`) and hits the plane ahead (`t > 0`), with no angular threshold. This is exactly "seen
from above": a camera below the plane draws no grid, and a camera at eye level keeps its floor grid
to the horizon instead of having it switched off. _Alternative:_ keep a minimum grazing angle —
rejected, because that threshold is the bug.

### Each line family fades by its own screen spacing

`gridLevel` computes, per axis, the distance to the nearest line in device pixels and the number of
pixels per cell (`1 / fwidth(p / cell)`), then multiplies each axis's line coverage by
`smoothstep(4 · pixelRatio, 12 · pixelRatio, pixelsPerCell)` and takes the larger of the two axes'
coverage. At an oblique view the receding family dissolves while the cross-wise family stays crisp;
near the horizon both dissolve, so the grid ends at the horizon without a wash. _Alternatives:_ the
current single cull on the worst axis (the bug); OBC's `1 - min(line, 1)` with no cull, which
leaves a bright band at the horizon in the `ifc` style's grazing views (visible in its screenshots).

### No focus fade

The grid is drawn wherever the ground is visible; `uFocus` and `uFadeR` go. The fade radius is what
cuts the picture off when zoomed in. _Alternative:_ keep a fade scaled to the view — rejected as
the same class of bug in a milder form.

### The upright grid and its machinery are removed

From `blueprint-pass.ts`: `uWallP`, `uWallN`, `uWallR` and the `heading` used to set them. From
`FrameState`: `centre` and `focus`/`fadeRadius`. From `blueprint.ts`: `FrameTracker` and its
per-frame traversal of the scene, which existed only to find the building's centre; the effect
keeps a two-field state (`gridY`, `xray`) fed straight from `EffectContext`. This is also a small
performance win: no scene traversal per frame.

### The heights and widths stay

0.2, 1, 5 and 25 m at 1, 1, 1.5 and 1.5 CSS pixels wide, and the `GRID` colour with its per-level
alphas, stay as they are: they give the drafting look, and each level's fade is now what selects it.

## Risks / Trade-offs

- [A bright band or moiré at the horizon at grazing angles] → the per-axis spacing fades; validate
  with eye-level and grazing pictures at pixel ratios 1 and 2, and on a large model (elmstead) as
  well as the cottage. If a band remains, add a distance fade keyed to the camera distance.
- [A flat elevation loses its graph paper] → accepted by the user; the paper, vignette and
  line-work still read as a print.
- [The grid covers the whole ground, so a picture may look busier than before] → the oldest level
  fades out as its cells grow; check the default views against the previous pictures.
- [The existing pixel test samples a corner whose luma steps change] → update its thresholds from
  the new picture, and add the eye-level and from-below checks so the behaviour is pinned.

## Migration Plan

None: a viewer style with no persisted state. URLs, snapshots and the `ifc` style are unchanged.
`elm-52`'s delta must be synced into the main spec before this change is archived, or the archive
step refuses these MODIFIED requirements.