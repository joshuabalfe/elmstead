# Design

## Context

Furnishings are drawn by `drawFurnishings` in `src/shared/render/plan.ts`, only by `renderPlan`;
the viewer's plan-style overlay (`renderFloor`, `renderWallTops`, `renderPlanAnnotations`) draws
none, by an existing requirement. Room labels already show the pattern to follow: `roomTags` in
`plan.ts` gives each label's text and place, the plan draws it as SVG text, and the viewer draws
the same tags as flat planes that `updateOrientation` yaws to the camera, at the topmost shown
storey's ceiling, under **Show Labels**; the constraints already have an independent switch
(**Show Constraints**, `?constraints=`), which is the pattern for a second one. A furnishing's overall size is already derived from its
kind and overrides in `src/shared/geometry/furnishing.ts`.

## Goals / Non-Goals

**Goals:**

- One source for the label text, used by the plan and the viewer.
- Labels with their own switch, and the room labels' storey rule and snapshot default.

**Non-Goals:**

- No schema field, no model edit, no IFC property or name change.
- No dependency between the furniture switch and **Show Labels**: neither changes the other.
- No collision avoidance between labels.
- No label for a ghost that Diff mode draws for a removed furnishing: labels are built once from the
  one model the viewer shows (`labels.build`), as room labels are.

## Decisions

- **Text from one function in `furnishing.ts`.** `furnishingLabel(f)` returns the two lines, so the
  plan and the viewer cannot disagree and a test can pin the wording. Alternative: format in each
  renderer. Rejected: it is how the two drift apart.
- **Two lines, not one.** At 9 px type, about 0.6 em a character, a one-line `Chair 450 × 450 × 900`
  is about 113 px wide against a 45 px chair, and the size line alone is about 81 px. Two lines save
  about a quarter of the width, so a small piece's label still overflows it either way. Two lines
  are kept because the name then does not lengthen the size, and the label stays compact. The
  type is 9 px for the first line and 8 px for the size, set in `style.ts`.
- **Plan: SVG text at `at`, upright.** Text is not turned with the furnishing, so it is always
  readable, and sits at the furnishing's centre where the id label already goes. With `--ids` the id
  moves below the label. The text is `C.ink`, which the plan-versus-3D comparison already ignores
  (17 off the wall colour, tolerance 5), and has **no halo**: the natural halo is white, which is
  `C.paper`, and would put paper pixels over floor the 3D top view shows as room tint. Alternative:
  a halo in a new ignored colour. Rejected: it adds a palette colour to hide a problem the dark text
  on a light tint does not have. Alternative: place it at the furnishing's top edge. Rejected: needs
  a rotated offset and still collides with neighbours.
- **Viewer: flat plane yawed to the camera, just above the furnishing's top.** The same `flatLabel`
  as room labels, so the topmost-storey rule, snapshots and occlusion by an upper floor apply
  without new code. Each storey gets a fourth group for them, under one top-level group that the
  **Show Furniture Labels** switch shows and hides, so the room labels' group (and **Show Labels**)
  is never touched. They are on by default and off in snapshots, as room labels are, so a default
  view is unchanged and `?furniture=1` is how a snapshot asks. Alternative: furnishing labels in the
  storey's label group, under **Show Labels**. Rejected on request: it could not turn furniture off
  without the rooms. Alternative: make the furniture switch depend on **Show Labels**. Rejected:
  independent switches are simpler to reason about and match **Show Constraints**. A true
  camera-facing sprite would show through floors above. It uses `flatLabel` and `updateOrientation`, so how it turns to
  the camera is the room labels' behaviour and needs no scenario of its own. The viewer's label
  texture keeps its own halo, which is fine there because snapshots leave labels off and the
  comparison does not read it. Alternative: at the storey ceiling like rooms. Rejected: far from a
  low piece, and it would stack on the room label.
- **A `furnishingTags(storey)` beside `roomTags`**, giving id, lines, centre and top height (storey elevation plus `elevationOffset` plus height), so the
  viewer takes its labels from the same place as the plan and the test hook can list them
  (`window.__elmsteadFurnishingLabels`, like `__elmsteadRoomLabels`).
- **Plan extent unchanged.** Labels are not added to the drawing bounds; the viewer overlay's bounds
  must not change, so labels are drawn only by `renderPlan`.

## Risks / Trade-offs

- [One more control on the toolbar] → It sits directly under **Show Labels** and uses the same
  switch component.

- [Labels wider than small furniture overlap neighbours or room names in a tight room] → Small
  type with a halo; check on the Williamson Street and example models, and tune size before
  merging. Overlap is accepted.
- [A label near the plan's edge is clipped] → The extent is not widened, by requirement; check the
  models and add margin only if one clips. A chair's label is wider than the chair, so one at the
  sheet's edge is the case to look at.
- [A viewer label low in a room is hidden by walls in an oblique view] → The same as room labels
  under an upper floor; the top view shows all.
