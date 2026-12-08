# Tasks

## 1. Lower resolution while moving

- [x] 1.1 In `StyledRenderer`, detect camera motion (position, rotation, zoom, projection) and fit the composer at `min(display ratio, MOVING_PIXEL_RATIO)` until 150 ms after the last change, then at the display ratio. Give effects the effect's ratio, width and height. Draw the overlay stage at the display's ratio.
- [x] 1.4 Make the limit a URL parameter (`?moving=<ratio>`) and default it to 2, the display's maximum ratio, so that nothing drops by default: 0.75, 1.25 and 1.5 were each softer than wanted.
- [x] 1.2 Report the effect's pixel ratio and whether it is moving in `describe()` and `__elmsteadRenderInfo` (`src/shared/viewer-hooks.ts`).
- [x] 1.3 Make a snapshot always draw at the full ratio.

## 2. Half-resolution cleanup

- [x] 2.1 Run the sketch's eight morphology passes on half-size buffers, with a downsample first, and the despeckle at full size, which keeps a flagged pixel only if it also disagrees with the opening a pixel or so away (the half-size opening can be a pixel out at a silhouette).
- [x] 2.2 Compare pictures of the old and the new look (cottage and elmstead, pixel ratios 1 and 2) and judge by looking that ink lines, hatching and cracks are as before.

## 3. Tests and docs

- [x] 3.1 A step of `tests/viewer-styles.test.ts`: the effect is at a reduced ratio while the camera moves, back at the display's ratio at rest, and the canvas stays at the display's; and a check in its snapshot test that a snapshot's effect never drops (watched every frame of a zoom). Each fails when its behaviour is removed (checked by mutation). Run the style group, `npm run test:changed`, typecheck, format and `npx openspec validate --all`.
- [x] 3.2 Update `docs/rendering.md` (cost, the moving state, the cleanup's resolution).

## 4. Measure

- [x] 4.1 Measure GPU CPU time per frame before and after, in software GL, for `blueprint` and `sketch`, at pixel ratios 1 and 2, moving and at rest, and put the table in the pull request.
- [ ] 4.2 Not done: a frame time on real hardware. `?perf=1` (task 5.8) shows frames drawn and why; it does not time a frame. On an Apple M5 Pro through Metal at a pixel ratio of 2 the idle viewer drew no frames and cost about 7–12 ms of GPU-process time per second (the compositor's own), in every style and URL tried. Left for a later change; the archive carries it.

## 5. Skip idle ticks

- [x] 5.1 Add `src/frontend/scene/frame-signature.ts` and test it (`tests/frame-signature.test.ts`, 40 cases): every kind of change alters it; setting a value to what it was, and recomputing world matrices, do not.
- [x] 5.2 In `StyledRenderer`, skip a tick unless the fingerprint differs, a window is open, a draw is requested, a sharp frame is owed or the heartbeat is due; count frames drawn and skipped in `__elmsteadRenderInfo`; record a frame as drawn only if three.js rendered.
- [x] 5.3 In the engine, open a window for a button press or release, the wheel and keys and for every call into the viewer's API and when it finishes; request a draw when a Fragments model reports a view update and in `announce`. Add `__elmsteadRedraw`, `__elmsteadHeartbeatMs` and `__elmsteadDrawWindows` for tests.
- [x] 5.4 Test pages turn the heartbeat and the windows off. Add `tests/viewer-idle.test.ts` (to `browser-labels`): no frame is drawn at rest; after each of 15 kinds of user change (orbit, zoom, switches, Transparency, three styles, resize, another model) the canvas equals a frame drawn afresh; the sharp frame after motion arrives unprompted.
- [x] 5.5 Run the whole browser suite with `ELMSTEAD_STALE_CHECK=1` (each pixel read checks staleness) and fix every miss. It found three, recorded in `design.md`: a tick that drew nothing recorded as drawn (a failed hot reload left the old building on the canvas), Fragments' item visibility, and a read that landed on the moving frame. Final run: 19 files, 171 tests, none stale, windows and heartbeat off.
- [x] 5.6 Measure frames and GPU work at rest per style, and put them in the pull request; update `docs/rendering.md`.
- [x] 5.7 ELM-52's task 6.9 (skip idle redraws) is done by this change.
- [x] 5.9 Turn the heartbeat off by default (`HEARTBEAT_MS` is Infinity); `?heartbeat=<ms>` turns it back on. At rest the viewer draws no frames. A test on a page with the defaults checks it.
- [x] 5.8 Add `?perf=1`: a panel with the last second's frames drawn and skipped, which reasons held for the drawn ones, and what changed the last time the fingerprint did (`scene/perf-overlay.ts`, `describe().reasons`, `lastChangedBy`), so a viewer that does not idle says why. Tested in `tests/viewer-idle.test.ts` and `tests/frame-signature.test.ts` (`firstDifference`).
