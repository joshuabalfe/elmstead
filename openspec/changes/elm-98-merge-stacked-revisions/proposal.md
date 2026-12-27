# Proposal

## Why

Two checked revisions that edit different parts of one element clash today, and the later one wins the
whole element. In Elmstead, `garage-simple` shortens the end of `wall-garden-boundary` and
`dining-extension` moves its start; `garage-simple` shortens the end of `wall-garden-party-fence` and
`stairwell-extension` moves its start. Nothing in either edit depends on the other, but stacking them draws
the boundary and fence running back through the garage. Revisions are written against the same base, so
sibling revisions that touch one element in different fields are common, and the owner expects them to
combine.

## What Changes

- **Composition:** a stack merges an element two layers both changed field by field, three-way against the
  base. A field only one layer changed takes that layer's value; a field both changed to the same value
  is kept; a field both changed differently is a clash, and the later layer wins that field.
- **Changed against removed** is still a clash, and the removal wins: an element is not half there.
- **Viewer:** an element whose merged value is in no layer's IFC is drawn from an IFC the dev and preview
  server composes for the stack. Without it (a static host) the viewer falls back to today's behaviour,
  the later layer drawing the whole element, and says so.
- The clash marks and the status line name the fields as well as the ids, and appear only for a real
  conflict.
- Not in this change: merging inside a field (two edits to different points of one outline), the Diff
  view and the plan pictures of a composed stack beyond what they already read from the composed model,
  and nested revisions, which already compose by being built on their parent.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `model-diff`: composing revisions merges by field.
- `ifc-viewer`: merged elements are drawn, and clashes are field-level.

## Impact

- `src/shared/diff/patch.ts` (`composeRevisions`), `src/frontend/lib/layer-plan.ts`,
  `src/frontend/scene/engine.ts`, the dev and preview routes in `src/frontend/vite/plugin.ts`, and the
  tree's clash marks.
- `docs/rendering.md` and `docs/modelling.md` (stacking revisions).
- No schema change, and no change to what `build` writes.
