# Proposal

## Why

The blueprint and sketch styles (ELM-52) are sluggish when the camera moves, sketch most of all. Measured
in the real viewer, in software GL on elmstead at 600 x 400, counting the GPU process's CPU time per
frame (the main thread costs 1 to 2 ms per frame in every style, so this is all pixel work):

| style     | GPU work per frame |
| --------- | ------------------ |
| ifc       | 67                 |
| plan      | 178                |
| blueprint | about 270          |
| sketch    | about 925          |

Taking the sketch pass apart: cleaning the ink buffer (eight morphology passes and a despeckle, every
frame, at full resolution) is about 59% of the frame, the composite shader 23%, the second scene draw for
normals and depths 9%, and the ordinary draw, output and overlays the last 9%. The cost follows the
number of pixels, so on a display at a pixel ratio of 2 it is about four times as much again.

## What Changes

- **The effect draws at a lower resolution while the camera moves**, and at full resolution once it has
  been still for a moment. A pan or an orbit is the moment the picture is already changing every frame, so
  softer pixels cost little there; the picture sharpens by itself when the camera rests. Applies to
  `blueprint` and `sketch`; `plan` and `ifc` draw straight, as before.
- **The sketch's ink-buffer cleanup runs at half resolution**: its eight opening and closing passes work
  on half-size buffers, and only the final despeckle (which decides where a speck was) runs at full
  size. About three full-size passes of work instead of nine.
- Overlays (labels, dimensions, markers) are still drawn at full resolution on the canvas, so they stay
  crisp while the camera moves.
- The viewer's hook `__elmsteadRenderInfo` reports the effect's current pixel ratio and whether it is
  in its moving state, for tests.

Not in this change: skipping redraws when nothing changed (task 6.9 of ELM-52), and cheaper composite
shaders.

## Impact

- Spec: `ifc-viewer`, one added requirement (_Effect styles stay responsive_).
- Code: `src/frontend/scene/post.ts`, `src/frontend/scene/effects/sketch-pass.ts` and its shaders,
  `src/shared/viewer-hooks.ts`, `docs/rendering.md`.
- The resting picture of `sketch` changes slightly, because its cleanup buffers are half size. `plan`,
  `ifc` and every snapshot are unchanged.
