# Proposal

## Why

ELM-70 lets the viewer stack revisions as layers, but kept its scope to a proof of concept. Several
subsystems still read only the last applied revision, so on a stack the hover label, the measure
tool, storey motion, sun shadows and constraint labels can disagree with what is drawn. And a model
whose base is not built has no defined behaviour when a second revision is checked.

## What Changes

- Hover identification, the measure tool, storey motion, sun casters, stair-edge lines and the
  constraint labels read the stack's composed building, or every applied layer where they work on
  geometry, instead of the last applied revision alone.
- When Existing is not built, the revision rows act as radio buttons that show one revision whole,
  nothing is stepped, and the status line says to build the base.
- Not in this change: building combined IFCs or CLI snapshots of a stack.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ifc-viewer`: the subsystems above follow the stack, and a model with no built base shows one
  revision at a time.

## Impact

- `src/frontend/scene/engine.ts`, `storey-motion.ts`, `identify`, measure and sun code, and
  `components/Toolbar.tsx`, `lib/model-session.ts`.
- No schema, model or IFC change.
