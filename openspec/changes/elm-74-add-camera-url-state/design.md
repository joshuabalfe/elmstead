# Design

## Context

See proposal.md for the motivation. Today the engine reads `?view=` and `?camera=` once, in `load()`
when a model is not being kept (`keepView` false), and `writeParam` already mirrors the other
switches into the URL with `history.replaceState`. The camera is an OBC `OrthoPerspectiveCamera`
over camera-controls. What matters for this change:

- Entering orthographic, OBC moves the camera to 200 m from the target and sizes the frustum from
  the perspective field of view at that distance, at zoom 1. The frustum is therefore canonical, and
  an orthographic view is fully set by position, target and zoom.
- Leaving orthographic, OBC restores the perspective distance from before, unless
  `projection.matchOrthoDistanceEnabled` is on, when it sets the distance whose perspective view
  has the same height at the target as the orthographic one.
- `load()` re-applies `params.get("camera")` on every non-kept load, and `writeParam` mutates that
  same `params`, so once the camera is written to the URL a model change would drag the new model
  to the old model's pose.
- `window.__elmsteadRenderInfo().camera` already reports position, target, zoom and projection, so
  tests can read the pose without new hooks.

## Goals / Non-Goals

**Goals:**

- The URL reproduces the view: reopening it gives the same pose, zoom and projection.
- The Orthographic switch converts a view without changing what is seen at the target.

**Non-Goals:**

- First-person position, a copy-link button, and any change to snapshots or `render` output.
- Reproducing the horizontal extent in a differently shaped window: the frustum's height is what a
  URL fixes, as with any shared camera.

## Decisions

**Format: a seventh `camera=` value and `proj=ortho`.** The six-number form keeps its meaning, and a
reader (human or LLM) sees the pose in one place. Alternatives: a separate `zoom=` (spreads one
state over three parameters, and zoom means nothing without `proj`), or one opaque `cam=` token
(unreadable, breaks every existing URL and the documented `camera=` recipe). Perspective is the
default, so `proj` appears only for orthographic and the common URLs stay short.

**Writing: debounced, from the controls' `update` event, after the first model is ready.** Each
update restarts a 250 ms timer; when it fires the pose is formatted (position and target to a
micrometre, zoom to four significant figures) and written only if the string changed, so rounding
noise cannot cause writes. Hooking the camera itself covers every cause (drag, wheel, snaps, fly to
a change, storey sweeps, model changes) without each call site remembering to write. Arming after
the first model is ready keeps a `?view=sw` URL as it is until something moves the camera. A write
sets `camera`, sets or drops `proj`, and drops `view`, which the camera now supersedes. Positions are
rounded to a micrometre, not a millimetre: the Top view's heading lives in a 1 to 12 mm horizontal
offset of the eye from its target (`cameraForView`), and rounding the two ends independently to a
millimetre could turn a reopened plan by tens of degrees.

**The written zoom is relative to the frustum the camera was born with.** OBC rescales the
orthographic frustum by the window's height ratio on every resize, so a raw zoom means different
metres once the window has changed. The URL carries zoom × (reference ÷ live frustum height), where
the reference is the frustum height OBC gave when the camera last became orthographic, and
`setCamera` converts back. That fixes the height at the target, which is what the switch keeps too. Nothing is
written in snapshot mode or while walking. Alternative: write on pointer-up only, which misses the
wheel, snaps and programmatic moves.

**Reading: `camera` and `proj` are captured from the URL at start and applied only on the first
open.** `load()` takes them from that captured copy, not the live `params`, so a model change frames
the new model as the spec says. Orthographic is restored the way OBC enters it (switch the
projection, then `setLookAt` and `zoomTo`), so the frustum is canonical and the zoom means what it
did when it was written. `view` is applied first, as now, and the camera replaces it.

**Switch: convert with the height at the target held fixed.** To perspective: set
`matchOrthoDistanceEnabled` for that one switch, so the distance is (frustum height ÷ zoom) ÷
(2·tan(fov/2)). To orthographic: read the perspective distance d first, switch, then zoom to
(frustum height) ÷ (2·d·tan(fov/2)), which undoes OBC's fixed 200 m. Direction and target are
untouched. The switch's state is the projection manager's, updated from its `onChanged` event, so a
snap, a URL camera and the switch itself all keep it true. In first-person mode it is disabled,
reads Off, and the conversion is not attempted (OBC refuses it there). Alternative: a stored
"perspective" preference that snaps respect, rejected in discussion because the URL and the switch
would then describe a preference, not the camera.

**Tests read the real camera.** A viewer test drives the camera, reads the URL and
`__elmsteadRenderInfo`, reopens the URL in a fresh page and compares. Pure formatting and parsing
live in `lib/view.ts` with unit tests, in the style of `parseCameraSpec`.

## Risks / Trade-offs

- [Rounding makes the reopened view differ slightly] → micrometre positions and four-figure zoom
  keep it well under a pixel at viewer scales; the tests allow that tolerance and no more.
- [Many `replaceState` calls while dragging] → the debounce writes once per pause, and an unchanged
  string writes nothing.
- [The URL changes after load though the user did nothing, if a late camera move happens] → every
  such move is a real camera change; this is the intended mirror, and tests that read other
  parameters are unaffected because only `camera`, `proj` and `view` are touched.
- [A malformed `camera` value] → unchanged: it fails visibly as it does today.
- [OBC's `matchOrthoDistanceEnabled` or the 200 m behaviour changes in an upgrade] → the round-trip
  test fails, and dependencies are pinned exactly.
