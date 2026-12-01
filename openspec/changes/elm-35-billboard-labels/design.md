# Design

## Context

`src/frontend/scene/labels.ts` draws room labels and (since ELM-34) furnishing labels with
`flatLabel`: a textured plane lying horizontally (`FLAT_LABEL_BASE`) and yawed about the vertical
axis by `updateOrientation`, which `labelHeading` computes from the camera's screen-right. Six call
sites (`engine.ts`, `walk.ts` through `ctx.updateLabelOrientation`) keep it current. It exists so a
floor above could occlude a lower floor's labels. `labelledStoreys` already draws only the topmost
shown storey's labels, so that job is done. `billboard()` in `billboard.ts` is a camera-facing
`THREE.Sprite` with a halo texture, already used for constraint and measurement labels.

## Goals / Non-Goals

**Goals:**

- Room and furnishing labels that face the camera directly in every view.
- The same anchors, text, halo, switches and storey rule as today.

**Non-Goals:**

- No change to the plan's dimension lines, which stay flat at the ceiling.
- No change to constraint, measurement or hover labels, which are already sprites.
- No change to what a label says, the plan drawing, the IFC or the models.

## Decisions

- **Use `billboard()` with depth testing off, at the labels' current render order.** Labels are
  text, and a sprite that stands up through the ceiling plane would be sliced by nearby wall tops if
  it were depth-tested, which reads worse than a label seen past a wall. The cost is that a far
  room's label can show through a near wall; this was accepted. Alternative: depth-tested sprites,
  like constraint labels. Rejected for the slicing. Alternative: keep flat labels. Rejected: it is the
  request.
- **Delete the orientation machinery.** `flatLabel`, `FLAT_LABEL_BASE`, `labelYaw`, `flatLabels`,
  `updateOrientation`, `Labels.updateOrientation`, `ctx.updateLabelOrientation` and its calls, the
  `controls` "update" listener that fed it, and `labelHeading` with its test. A sprite needs none of
  it. Nothing else reads them (checked).
- **Room text gets its own group; furnishing labels already have one.** A storey's label group also
  holds the flat dimension lines, so hiding that group would hide the dimensions too, which must
  stay as they are. The room sprites go in a sub-group of the storey's label group, kept out of
  `StoreyGroups` (the storey animation moves every group in that tuple, and a child moves with its
  parent already). Hiding for the roof or first-person mode switches that sub-group and the
  furnishing group, never the label group.
- **Hide labels while their storey's roof is drawn.** A depth-tested flat label under the roof is
  hidden by it today (checked on Williamson Street on the Roof notch: no room label shows on the
  roof), while a sprite with no depth test would draw over it. `storey-motion.ts` already calls
  `updateAnnotationVisibility()` after every selection change, after `viewState.roof` is set, so
  nothing new calls it. What is missing is the roof state: a `roofNotch()` accessor on the scene
  context, read with `roofsShown` and only for a storey that has roofs (`roofsShown` is true
  whether or not it has any).
- **Hide labels in first-person mode.** From inside a room, every room's label would show through
  the walls at once. The hover label already hides in walk mode, so labels do too, and come back on
  exit. `updateAnnotationVisibility()` also reads `ctx.isWalking()`, and the walk module calls it
  on entry and exit where it now calls `updateLabelOrientation` (as does `onWalkExit` in
  `engine.ts`).
- **Hooks report what a label is.** `__elmsteadFurnishingLabels` rows gain `sprite` and `depthTest`,
  and a sibling hook does the same for room labels. A test can then say a label is a camera-facing
  sprite that is not depth-tested, which is how "faces the camera" and "in front of the wall" are
  checked: by type and material, not by pixels.
- **Dimension lines stay flat.** They are drawn geometry in a flat overlay; only the text labels
  change.

## Risks / Trade-offs

- [Labels of far rooms show over near walls in oblique views] → Accepted. It is the same effect as
  the red constraint labels have drawn above everything.
- [A label drawn over the roof if the hiding rule misses a case] → The Roof-notch scenario and a
  screenshot of a roofed model before and after check it.
- [Label size varies with distance, as sprites at the plan's text scale do] → Same as constraint
  labels; they stay at the plan's text scale in the world.
- [Walk mode loses its labels] → Called out above; reversible by one line if unwanted.
