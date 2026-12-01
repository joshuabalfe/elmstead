# Proposal

## Why

A proposal often grows in steps. Williamson Street's owner may agree to move the bathroom into
bedroom 2, and the next question builds on that: what goes in the room it frees up. Today a
revision can only revise the existing building. A revision can already import another revision and
call `revise()` on it, but the pipeline doesn't know it has a parent. It is named, diffed,
constrained and listed as a revision of Existing, so its diff mixes the first step's changes with
its own, and the viewer shows the two as unrelated siblings.

## What Changes

- A folder revision may have its own `revisions/` folder. A revision inside it is a **nested
  revision**, and the folder revision it sits in is its **parent**. Nesting can go to any depth.
  It imports its parent's `index.ts` by a relative path, the way a top-level revision imports the
  model: `../index.js` from a file revision, `../../index.js` from a folder revision's `index.ts`.
- A nested revision's outputs are named by its path from the model, joined by `@`:
  `williamson-street@bathroom-into-bedroom-2@study-desk`. Every segment must be kebab-case. Building
  a nested revision leaves its parent's outputs untouched.
- A nested revision's **base** is its parent, not the model. Whatever the revision requirements
  say about "the base" now means the parent:
  - it keeps its parent's storeys;
  - without its own constraints file, it inherits the constraints of its nearest ancestor that has
    one;
  - its diff file, Diff mode in the viewer and Diff snapshots compare it with its parent, so they
    show only what this step changes.
- Viewer:
  - the revision tree nests a revision's children beneath it, at any depth;
  - Arrow Left and Arrow Right step through the tree in depth-first order;
  - a link to a nested revision expands every row above it;
  - a parent that is not built is shown disabled, as Existing is.
- `npm run watch` maps files under a nested revision to that revision. As with a base model,
  changing a parent does not rebuild its children.
- Docs and the `propose-a-model-revision` skill describe when to nest a revision and how.

Nothing changes for current models: no folder revision has a `revisions/` folder yet, so every name,
output and tree row stays as it is.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `model-revisions`: a folder revision can hold revisions, and a nested revision's base is its
  parent. This affects the output names, storeys and constraint inheritance.
- `model-diff`: the diff file of a nested revision compares it with its parent and names it.
- `ifc-viewer`: the revision tree nests, the stepping order and expansion follow it, and Diff mode
  and Diff snapshots compare with the parent.
- `dev-loop`: watch targets include nested revisions and their constraints files.

## Impact

- `src/backend/paths.ts`: revision detection, names and the base path walk up the nested folders.
- `src/backend/cli/load.ts` and `src/backend/cli/index.ts`: the parent is loaded as the base. The
  base's output name is the parent's name, not the text before the first `@`.
- `src/backend/constraints/load.ts`: constraints are inherited from the nearest ancestor.
- `src/frontend/lib/revisions.ts`, `src/frontend/components/Toolbar.tsx`,
  `src/frontend/scene/diff-mode.ts` and the engine's revision stepping: the tree and the parent
  diff.
- `scripts/watch-targets.ts`.
- Tests: `paths`, `load`, `cli-revisions`, `constraints`, `watch-targets`,
  `viewer-revision-names` and `viewer-revisions`, plus a nested fixture under
  `tests/fixtures/revised`.
- Docs: `docs/modelling.md` (Revisions) and `.agents/skills/propose-a-model-revision`.
- No schema change and no new dependency.
