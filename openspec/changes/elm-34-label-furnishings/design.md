# Design

## Context

Furnishings are drawn by `drawFurnishings` in `src/shared/render/plan.ts`, only by `renderPlan`;
the viewer's plan-style overlay (`renderFloor`, `renderWallTops`, `renderPlanAnnotations`) draws
none, by an existing requirement. Room labels already show the pattern to follow: `roomTags` in
`plan.ts` gives each label's text and place, the plan draws it as SVG text, and the viewer draws
the same tags as flat planes that `updateOrientation` yaws to the camera, at the topmost shown
storey's ceiling, under **Show Labels**. A furnishing's overall size is already derived from its
kind and overrides in `src/shared/geometry/furnishing.ts`.

## Goals / Non-Goals

**Goals:**

- One source for the label text, used by the plan and the viewer.
- Labels that follow the room labels' switch, storey rule and snapshot default.

**Non-Goals:**

- No schema field, no model edit, no IFC property or name change.
- No new switch.
- No collision avoidance between labels.

## Decisions

- **Text from one function in `furnishing.ts`.** `furnishingLabel(f)` returns the two lines, so the
  plan and the viewer cannot disagree and a test can pin the wording. Alternative: format in each
  renderer. Rejected: it is how the two drift apart.
- **Two lines, not one.** A narrow piece (a 450 mm chair, 45 px on the plan) would carry a one-line
  `Chair 450 × 450 × 900` four times wider than itself. Two short lines are about half as wide. The
  lines are the name or kind, then the size.
- **Plan: SVG text at `at`, upright.** Text is not turned with the furnishing, so it is always
  readable, and sits at the furnishing's centre where the id label already goes. With `--ids` the id
  moves below the label. A halo (paint-order stroke) keeps it legible over outlines and tints.
  Alternative: place it at the furnishing's top edge. Rejected: needs a rotated offset and still
  collides with neighbours.
- **Viewer: flat plane yawed to the camera, just above the furnishing's top.** The same `flatLabel`
  as room labels, added to the storey's label group, so **Show Labels**, the topmost-storey rule,
  snapshots and occlusion by an upper floor all apply without new code. A true camera-facing sprite
  would show through floors above. Alternative: at the storey ceiling like rooms. Rejected: far from
  a low piece, and it would stack on the room label.
- **A `furnishingTags(storey)` beside `roomTags`**, giving id, lines, centre and top height, so the
  viewer takes its labels from the same place as the plan and the test hook can list them
  (`window.__elmsteadFurnishingLabels`, like `__elmsteadRoomLabels`).
- **Plan extent unchanged.** Labels are not added to the drawing bounds; the viewer overlay's bounds
  must not change, so labels are drawn only by `renderPlan`.

## Risks / Trade-offs

- [Labels wider than small furniture overlap neighbours or room names in a tight room] → Small
  type with a halo; check on the Williamson Street and example models, and tune size before
  merging. Overlap is accepted.
- [A label near the plan's edge is clipped] → The extent is not widened, by requirement; check the
  models and add margin only if one clips.
- [A viewer label low in a room is hidden by walls in an oblique view] → The same as room labels
  under an upper floor; the top view shows all.
