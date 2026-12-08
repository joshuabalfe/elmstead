# Design

## Measuring

Chromium's `SystemInfo.getProcessInfo` gives each process's cumulative CPU time. Software GL (SwiftShader)
does its pixel work on the GPU process's threads, so GPU-process CPU time divided by frames is a cost
that does not move with machine load (wall-clock frame time did: the machine's load average was above
50). The stage costs came from taking each stage out in turn on the real viewer (the sketch pass, its
composite shader, its cleanup, its second scene draw). Software GL says what scales with what, not what a
real GPU spends: the proportions will differ there, and the task list asks for a frame time on real
hardware (task 4.2).

## Lower resolution while moving

`StyledRenderer` already owns the composer's size. It now compares the camera's position, rotation, zoom
and projection with the last frame's; a change marks the time. While the last change is under 150 ms
old, the composer is fitted at `min(display ratio, 0.75)`; after that, at the display ratio. Resizing the
composer reallocates its targets, which happens at the start and the end of a gesture, not per frame.

The effects read `EffectContext.pixelRatio`, `width` and `height` each frame, so they follow without
change: line widths stay the same in CSS pixels. The context carries the effect's ratio, not the
canvas's. The overlay stage draws to the canvas itself, so it stays at the display's ratio.

0.75 is a choice: at a ratio of 2 it is 14% of the pixels (the cost is close to that); at 1 it is 56%.
It is a constant (`MOVING_PIXEL_RATIO`).

## Half-resolution ink cleanup

The sketch's opening and closing (farthest, nearest, nearest, farthest, on both axes) exist to remove
specks and hairline cracks before ink is found. They worked on the full buffer. Now a downsample takes
one texel of each 2 x 2 block, the eight passes run at half size with half the radius (the same reach in
device pixels), and the despeckle, at full size, compares the full-size buffer with the upsampled result.
Taking one texel (not the nearest or the farthest) keeps the downsample from biasing silhouettes either
way; what it loses (a feature one pixel wide) is what the cleanup removes anyway.

The first version of this, with the despeckle unchanged, drew ragged ink: a half-size opening can be a
pixel out at a silhouette, so the despeckle called true edge pixels specks and swapped in blocky
upsampled values (4% of pixels differed from before, 2% after the fix below). A pixel is now a speck only
if it also disagrees with the opening at eight points a pixel or so away: an edge pixel agrees with the
opening on its own side, a speck or a crack disagrees all round. The test runs only for the few pixels
already flagged, so it costs nothing measurable.

What still differs: a thin, dense row of ink (the ridge of the example cottage's roof, drawn as a band of
dashes) comes out as sparser blobs. That is the style's known weak spot (thin dense geometry) moving,
not a new defect; both versions are in the pull request.

## Not done

- **Skipping idle redraws** (ELM-52 task 6.9): it needs reliable change tracking; it saves heat and
  battery at rest, not frame time while moving.
- **A single draw for colour and normals**: needs every Fragments material patched for multiple render
  targets, for about 9% of the frame.
- **A cheaper composite shader**: about 23% of the frame, and the look was tuned by eye, so it is the
  riskiest to touch. Revisit once these are measured on real hardware.
