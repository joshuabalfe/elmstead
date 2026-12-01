# Proposal

## Why

Room labels and furnishing labels lie flat on a horizontal plane and are only turned about the
vertical axis to follow the camera. That was a workaround so a floor above could hide the labels of
the floor below. The topmost-storey rule now draws only the topmost shown storey's labels, so the
workaround is not needed, and a flat label seen from a low angle is squashed and hard to read.

## What Changes

- Room names, areas and ids, and furnishing labels, are camera-facing billboards: they turn to face
  the camera directly in every view, so the text is never foreshortened.
- They are not hidden by walls or furniture. This replaces ELM-34's "a wall SHALL be able to hide a
  label".
- They are not drawn while the roof over their storey is drawn (the Roof notch), where the roof
  hides the flat labels today, and not drawn in first-person mode, where every room's label would
  otherwise show through the walls.
- The plan's dimension lines stay flat at the ceiling: they are drawn lines, not text labels.
- ELM-34's "Furnishing labels in 3D" says "When labels are on", which went stale when furnishing
  labels got their own switch; it now says "When furnishing labels are on".
- Constraint, measurement and hover labels, the plan, the IFC and the models are unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ifc-viewer`: how room and furnishing labels face the camera and what hides them; the Plan style
  bullet that describes room text as lying on a plane.

## Impact

- `src/frontend/scene/labels.ts` (the flat-label and yaw machinery goes; room and furnishing labels
  become sprites), `engine.ts`, `walk.ts` and `context.ts` (the orientation updates and the roof and
  walk hiding), `src/frontend/lib/view.ts` (`labelHeading` goes) and its test in `tests/viewer.test.ts`.
- `window.__elmsteadFurnishingLabels` and the room label hook report whether each label is a
  camera-facing sprite, for the viewer tests.
- `docs/rendering.md` describes the labels as flat planes and needs rewording.
