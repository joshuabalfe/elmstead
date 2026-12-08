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
old, the composer is fitted at `min(display ratio, limit)`; after that, at the display ratio. Resizing the
composer reallocates its targets, which happens at the start and the end of a gesture, not per frame.

The effects read `EffectContext.pixelRatio`, `width` and `height` each frame, so they follow without
change: line widths stay the same in CSS pixels. The context carries the effect's ratio, not the
canvas's. The overlay stage draws to the canvas itself, so it stays at the display's ratio.

The limit is 2 by default, which is the display's own maximum ratio (OBC caps it at 2), so by default nothing drops, and `?moving=<ratio>` opts in. It first shipped at 0.75, then 1.25 and 1.5, and each was softer than wanted once the idle redraws were fixed. Sketch orbiting at a ratio of 2, in software GL, costs 298 (0.75), 410 (1.0), 554 (1.25), 704 (1.5) and about 1,100 (2.0) ms of GPU CPU per frame, so the default gives up that saving for a sharp picture while moving. The mechanism stays (the motion detection, the owed sharp frame) for anyone who wants it, and it is tested with `?moving=`.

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

## Skipping idle ticks

OBC calls the renderer's `update()` on every animation frame and its default draws every time, so a viewer
at rest cost as much as one being orbited (about 55% of a core's worth of GPU in software GL for sketch).
`StyledRenderer.update()` now skips a tick when none of these holds:

1. **The frame's fingerprint differs** from the one taken after the last draw (`frame-signature.ts`). It
   hashes the camera, every visible object's visibility, layers, render order and local transform (not the
   world matrix, which is stale until three.js draws), each mesh, line, point set and sprite's geometry
   versions, draw range and instancing and its materials' versions, opacity, colours, textures and sizes,
   lights, the scene's background, fog and override material, the renderer's size, pixel ratio, tone
   mapping and clipping planes, and a few numbers from the caller (Transparency, the ground height, an
   epoch for the effect and composer). It costs about half a millisecond a tick. A hidden object's
   subtree is skipped. The fingerprint is taken after the draw, so what `onAfterUpdate` handlers did
   is part of the state that was drawn.
2. **A window is open.** `invalidate()` keeps drawing every tick for 500 ms. The engine opens one for
   a button press or release, the wheel and keys, and for each call into the viewer's API (not the pointer merely moving: it changes nothing, and a jittering pointer would keep the renderer drawing every frame) (wrapped generically, and again
   when an async call finishes). These are guesses about what might follow, and they cost frames, so
   they are a backstop: the tests turn them off (`__elmsteadDrawWindows`), because a window can only
   add frames, so it can only hide a change the fingerprint missed.
3. **A draw is requested** (`requestDraw()`, which sets OBC's own `needsUpdate`): when a Fragments model
   reports a view update (`model.onViewUpdated`: an item shown or hidden, tiles streamed in, which
   reaches the scene through buffers the fingerprint does not see), and when the viewer announces a
   change applied (`announce`, the frames its counters wait for). These are events that say the scene
   changed, not guesses, so they are always honoured.
4. **A sharp frame is owed**: the last frame was drawn at the moving pixel ratio and the camera has since
   rested for 150 ms.
5. **The heartbeat**, off by default. It first shipped at once a second, as a net under a change none of
   the above saw, so that such a miss would stay stale for a second at most. The checking below showed
   the net was not needed (the fingerprint, the requests and the windows left nothing stale in the whole
   browser suite), and it was the one thing drawing at rest, so it was turned off. `?heartbeat=<ms>`
   turns it back on, and the tests set it off explicitly, so a miss fails them.

The design is a net of independent layers, not one mechanism that must be complete. The fingerprint is
generic, so a scene module that changes something does not have to remember to say so; the windows cover
the changes it cannot see. Without the heartbeat a hole in both leaves the picture stale until the next
input or call, not for a second at most: the cost of a miss is higher, so a module that changes the
picture where the fingerprint cannot see must call `requestDraw()`.

**Checking for staleness.** The tests have an oracle: once the viewer is quiet, draw a frame afresh
(`__elmsteadRedraw`) and compare it with what the canvas showed (`staleness` in
`tests/support/viewer-page.ts`); software GL is deterministic, so the difference must be zero. With
`ELMSTEAD_STALE_CHECK=1` every pixel read in the suite applies it. `tests/viewer-idle.test.ts` applies it
to each kind of user change. Every test page runs with the heartbeat and the windows off, so the whole
browser suite, not just that file, fails on a change the renderer does not notice.

**What the checking found** (each is fixed, and the suite catches its return):

- A tick that drew nothing recorded its scene as drawn. The viewer pauses the renderer while a view
  change dissolves the old picture; a reload that failed during the pause removed the model, the
  fingerprint changed, nothing was drawn, and the next tick saw the new fingerprint as already drawn.
  The canvas kept the old building until something else drew. A frame now counts as drawn only if
  three.js rendered (`renderer.info.render.frame` moved). The windows had hidden this: two tests in
  `tests/viewer-hot-reload.test.ts` catch it now.
- Fragments applies an item's visibility (Ground off, a storey's furnishings) through buffers three.js
  does not version, so the fingerprint cannot see it. `model.onViewUpdated` is the signal.
- A pixel read in a test could land on the effect's lower-resolution frame, before the sharp one:
  `choose` waits for the display's pixel ratio.

## Not done

- **A single draw for colour and normals**: needs every Fragments material patched for multiple render
  targets, for about 9% of the frame.
- **A cheaper composite shader**: about 23% of the frame, and the look was tuned by eye, so it is the
  riskiest to touch. Revisit once these are measured on real hardware.
