# Design

## Context

See `proposal.md` for why. The relevant machinery:

- A viewer style is either material patches (`plan`, `ifc`) or a `StyleEffect` in
  `src/frontend/scene/effects/`: a background, an optional grid, per-material shader patches, and
  screen-space passes. `lib/view-style.ts` is the single list the selector, the engine and the tests
  read; `effects/index.ts` registers the effects.
- `blueprint` is the closest existing style: `BlueprintPass` draws the scene a second time into a
  half-float G-buffer of face normal, view depth and element class, then composites paper and
  line-work. It already draws silhouettes, creases, class changes, dashed hidden lines under
  Transparency, and respects the storey-sweep clipping plane and the effect contract.
- The renderer guarantees the parts every effect shares: overlays are drawn crisp over the result,
  the composer follows the viewport and pixel ratio, resources are freed on a style switch, and the
  opt-in sun's ground shadow is composited after the effect.
- `docs/rendering.md` describes each style's behaviour; the specs are in
  `openspec/specs/ifc-viewer/spec.md` and the delta in `specs/ifc-viewer/spec.md`.
- Determinism is a hard constraint: no clock, no random number, so a snapshot is reproducible.

## Goals / Non-Goals

**Goals:**

- A fifth style, `measured`, that reads as a ruled, hand-coloured architectural drawing on cream
  paper, with the model's geometry and classes legible.
- Self-contained: no behavioural change to `plan`, `ifc`, `blueprint` or `sketch`.
- Follow the existing style contracts: material patches apply to materials made later, the line-work
  is cut by the storey sweep, Transparency draws hidden lines, the ground switch works, and the
  picture is deterministic.
- Update the style list, selector, docs and the tests that enumerate styles.

**Non-Goals:**

- Printed dimension strings, a title block, or any new overlay.
- Invented material texture on walls (brick coursing, board-and-batten).
- Recolouring overlays or changing the overlay contract.
- Refactoring `blueprint` into a shared drafting pass (see Decisions).

## Decisions

### A new effect beside blueprint

`measured` is implemented as `measured.ts` (the `StyleEffect`), `measured-pass.ts` (G-buffer and
composite) and `measured-palette.ts` (paper, inks, fills, line widths), registered in
`effects/index.ts` and listed in `lib/view-style.ts`.

Alternatives considered:

- **Generalise `BlueprintPass` into a shared drafting pass** with paper, palette and line widths as
  parameters. Cleaner in the long run, but it reworks a working style and its tests for one new
  consumer, and the two styles differ in more than constants (grid versus none, ground hidden versus
  shown, tint patches versus blueprint fills).
- **Build on `SketchPass`** for its buffers and despeckle. Its passes are tuned for washes, hatching
  and paper grain, and run more work per frame; adapting it means extracting the same shared code
  while leaving a heavier pass running.
- **Copy the shape of `BlueprintPass`** (chosen). The G-buffer, edge detection and hidden-line code
  are similar, so `measured-pass.ts` starts as a deliberate near-copy with the same structure, then
  diverges in paper, line weights and the absence of a grid. This keeps `blueprint` untouched and
  makes a later extraction mechanical if a third drafting style appears.

### Flat pale tints from a per-class palette

`measured-palette.ts` holds `FILLS: Record<MaterialKind | "other", Fill>`, each a pale sRGB tint and
optional texture. The effect patches each material to output its tint, unlit, through
`chainShaderPatch` with the key `measured-<kind>` (as blueprint does).

- Walls cream; slabs, ground, paving and grass in stone/sage tints; roofs umber with tile courses;
  wood doors a pale plan-style brown (their panels a shade deeper), PVC doors off-white (panels a
  shade deeper); glazing pale blue-grey and still transparent, so the drawing looks through the
  windows as the IFC does; frames and sills near paper; stairs pale cream; railings
  dark slate; furniture tan; sanitary pale blue; structure oak; drainage verdigris. Each tint stays
  clearly darker than the paper and clearly lighter than the ink, as blueprint's palette does.
- Faces pointing up are lightened by a flat step; faces pointing down are darkened by one. The step
  is computed from the world normal (`normal * mat3(viewMatrix)`, as blueprint's fill patch already
  does), so it is a drawing convention, not lighting.
- Non-IFC colours (Diff's added, changed and removed highlights) are recognised by hue, as blueprint
  does, and become a `DIFF` palette tuned to read on cream: green, ochre-yellow and red, each clear
  of the model's own tints.
- Texture is drawn in the material shader, in the palette's `ink` at a fine width: roof tile courses
  in world Y on upward-facing roof planes at any pitch, and paving joints in world X and Z on
  near-horizontal paving faces. Each fades out once its spacing nears a pixel. Walls get no texture.
  Roof planes are not held to a near-horizontal test: the example cottage's gables are about 40°, and
  they must show courses.

### Line-work: three weights, warm ink, no wobble

`measured-pass.ts` keeps blueprint's edge model: a half-float G-buffer at two texels per CSS pixel
(one test per pixel where it already has a texel per device pixel), depth-step silhouettes, normal
and class-change creases, thin-line classes (`railing`, `drainage`), and the same `MAX_TEXELS` limit.

- A silhouette is 3 CSS px in `INK` (`0x2b2722`, warm near-black).
- A class change (a window or other material opening) is 1.8 CSS px; a crease is 1.15 CSS px, in
  the same ink at slightly lower strength. Three weights, so the outline, the openings and the
  plane changes read apart, even when the drawing is viewed zoomed out.
- Railings and downpipes use the crease weight on a silhouette, so posts do not merge.
- The pen's pressure varies across the sheet strongly enough to read at that size: the width of
  the three weights swells and thins with a deterministic function of position. The ink's density
  varies at a different rate.
- A line runs on past the corner where it ends by a fraction of its own length in the model
  (`OVERSHOOT`: 8%, at most 0.3 m, so a stub keeps its proportion as the camera zooms, and never more
  than 120 CSS px on screen), at its own weight. See _Overshoots from the model's edges_ below.
- The picture is anti-aliased the same way as blueprint's: four sub-pixel tests unless the buffer
  already has a device texel per pixel.
- Lines are ruled: no wobble, and no second pen pass.

### Overshoots from the model's edges

The overshoots (`measured-stubs.ts`) are built from the model's own edges and drawn over the
composite, rather than searched for in the picture.

- On the CPU, only when the drawn geometry changes (a signature of the drawn meshes, their
  transforms, buffer versions and drawn index ranges), every mesh the style patched is turned into
  its edges with `THREE.EdgesGeometry` at the composite's crease angle (about 44°), in world space.
  Fragments keeps no CPU copy of a tile's positions, so they are read back from the tile's own GPU
  buffer, drawn as points into one float atlas and read once; a stand-in geometry shares the
  buffer, and is let go (without freeing the buffer) with its geometry or the style.
- Collinear pieces, split by triangulation, T-vertices or by being separate elements, are merged
  into maximal lines. Each end of a line gets a stub of 8% of the line's length, up to 0.3 m,
  unless another line carries on from it at a turn under 40° (a faceted curve, such as a downpipe's
  rim, is one bending line, not a run of corners) or it stops on the middle of another line (a
  T-joint, such as a mullion meeting its frame's head: the pen stops at the line it meets).
- Every frame, before the composite, a classify pass with one fragment per stub (over a small
  texture of a texel per stub) runs the composite's own line test on the G-buffer a little inside
  the line's end, twice, and keeps the weights that fire at both: a stub draws only where its line
  is drawn, at each weight it has. The test runs once per stub, not at each corner of its quad.
- Then each stub is an instanced screen-space quad over the composite, as long as its length in the
  model on screen (at least 4 CSS px for a silhouette, a little less for the finer weights, and at
  most 120 CSS px), as wide as its heaviest weight. It fades
  along its length, is hidden where the G-buffer holds something nearer, and is blended with a
  minimum, so where it runs over its own line's end or another line the darker ink wins, as one pen.
- A line whose far end, or whose stub's tip, is behind the camera is cut at the near plane before
  its screen direction and depths are taken, so a long wall seen from close by still runs on past
  its corner.
- The stubs' data lives in one pair of arrays, read by the quads as instance attributes and by the
  classify pass as float textures. They are reused from one rebuild to the next and grow by
  doubling, freeing the old GPU buffers at once; everything is disposed with the style.

Alternatives considered:

- **Search the picture** (the first version): an edge pass recorded the line bands per G-buffer
  texel, an orientation pass took each band's direction from its structure tensor, and the
  composite cast rays round every pixel near the model and walked any line it found to see whether
  it ended short of the pixel. It found lines at any screen angle, but its stubs came out thick and
  smeared, and the search cost most of the frame. The edges are what a draughtsman runs on from,
  and they are known exactly.

Known gaps:

- No stubs on view-dependent silhouettes: the outline of a curved surface (a downpipe's side, a
  round column) is not an edge of the mesh.
- A stub can run on below the ground: the terrain is not in the G-buffer, so nothing hides it.
- Transparency's hidden lines and the cut a storey section makes have no stubs.
- The T-joint rule can drop a stub at some inside corners, where one line's end happens to lie on
  the middle of another line.

### Paper with no grid, and a drawn ground

- The background is the paper colour, `0xfbf8ee`, so anything that fades out (the terrain's edge)
  fades into paper rather than into white.
- The composite fills every pixel with no building with paper: a deterministic fine grain and a very
  faint mottling, no vignette. An empty pixel is exactly the paper.
- `grid: false` and no `gridY()`: the style draws no grid, like `sketch`. The `Ground` switch stays
  enabled and the terrain is drawn as a neutral pale stone tint, because the style's ground is the model's
  ground, not a drafting grid. The terrain's own faded edge remains visible.
- `background` is the paper, so the renderer's anti-aliased edges and the ground's opacity blend
  against paper, not white.
- The terrain is left out of the G-buffer (as `sketch` leaves it out of its buffers), so the
  ground's alpha-faded outer boundary is not a depth step and cannot become a ruled rectangle. The
  composite takes the colour pass's own pixel wherever the G-buffer has no building, and lays the
  paper's grain over it; paper and ground both come from that picture, so the ground's soft edge
  fades into paper with no line.

### Transparency and the sun

- While Transparency is on, a second G-buffer holds the classes behind the shell (doors, door
  panels, glazing, frames, stairs, furniture, sanitary ware, structure), drawn without the walls,
  and their edges are dashed (7 CSS px period, 55% strength) in a lighter ink under the visible
  lines, a little lighter than blueprint's. Hidden storeys (`GONE_OPACITY`) stay out of both buffers.
- The sun lights the fills. The patch runs after the stair bands and before the lighting chunks,
  sets `diffuseColor` to the pale tint, and leaves the Lambert pipeline to light it while the sun
  is on; with the sun off it overrides `outgoingLight` with the flat tint, so the no-sun picture is
  the drawing's flat-paint look. The renderer still composites the screen-space ground shadow after
  the effect, as it does for every effect style.

### Wiring, docs and tests

- `lib/view-style.ts`: append `measured` to `STYLE_IDS` and `STYLE_INFO` (label **Measured**,
  description "Ruled line-work and pale tints on cream paper"), add it to `POST_PROCESSED`.
  `drawsGround` and the default-style rules need no change.
- `effects/index.ts`: register `measured: createMeasuredEffect`.
- `docs/rendering.md`: the style table, the effects section, the grid paragraph and the limits/cost
  note; `docs/getting-started.md` names the styles in one sentence.
- Tests: `tests/view-style.test.ts` (exact id list, post-processed set), `tests/style-effects.test.ts`
  (registry agreement), `tests/viewer-styles.test.ts` (the paper, the absence of a grid, and a
  measured picture in headless Chromium). The exact-look tests stay out, as the file's header says:
  looks are judged by looking.

## Risks / Trade-offs

- **Duplication with `blueprint-pass.ts`** (~300 lines of G-buffer and edge code) → keep the files
  structurally parallel and comment the copied parts; extract a shared drafting pass only if a third
  such style appears. The duplication is the price of not touching a working, tested style.
- **Pale tints can be hard to tell apart**, especially in software GL and at small sizes → apply
  blueprint's rule (paper lightest, ink darkest, each class a distinct step), and check a real render
  of the cottage in every camera before calling it done.
- **World-space texture on sloped faces** can look wrong → roof courses are allowed on any upward
  roof plane, but paving joints stay on near-horizontal paving, and both fade once their spacing
  nears a pixel.
- **Diff hues competing with model tints** (grasses, doors, drainage are already coloured) → only
  non-IFC materials are hue-detected as Diff, and the `DIFF` colours are chosen clear of the palette.
- **Cost**: two scene draws per frame, three under Transparency, the same as blueprint, plus the
  stubs' classify pass (a fragment per stub) and their instanced quads. Rebuilding the stubs when the
  drawn geometry changes takes about 40 ms for elmstead's 6,600 stubs; the first build also waits
  once on the GPU for the tiles' positions. That is fine on a GPU; in software GL the viewer tests
  are slow, so use the existing cheap-rendering helpers and do not add heavy steps.
- **Spec lists go stale** → the delta updates every requirement that names the style count or the
  effect styles, not just the new one.

## Open Questions

None: the look, colour policy, texture policy, ground treatment and name were decided with the user
before this design was written.
