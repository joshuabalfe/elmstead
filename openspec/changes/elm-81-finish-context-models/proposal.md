# Proposal

## Why

ELM-79 added context models as a proof of concept and was merged with its built behaviour: the reference,
its placement and ids, building a referenced model first, the ground's holes, and the viewer. It left four
pieces for later, so this change carries them: context on the plans, the overlap check, `watch`, and the
revisions of a referenced model.

## What Changes

- **Plan:** a storey's plan draws the context walls and slabs the cut passes through, as a grey fill, in a
  band on the sheet, and the viewer's overlay and the plan-versus-3D comparison draw none.
- **Checks:** a context model's walls must not overlap the referencing model's walls, except where the
  referencing model's own element is shared with the neighbour (Elmstead's party chimney and the parapet
  return straddle the party line).
- **CLI:** `watch` rebuilds a model when a model it refers to changes.
- **References to revisions** (`model@revision`) are built, resolved and drawn.
- Not in this change: the owner's measurements for Sevenoaks.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `plan-rendering`: context on the plans.
- `context-models`: the overlap check.
- `cli`: `watch`.

## Impact

- `src/backend/render/plan*`, `src/backend/checks/`, `scripts/watch.ts`, `src/backend/cli/context.ts`, and
  `src/frontend/lib/context-ground.ts`.
- No schema change.
