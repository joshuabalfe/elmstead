# Design

## Context

`revise(base, edits)` already accepts any `BuildingModel`, so stacking edits works today. What is
missing is everything around it that assumes one level:

- `revisionOf()` (`src/backend/paths.ts`) takes the folder above `revisions/` as the model.
  `models/m/revisions/a/revisions/b.ts` would be read as revision `b` of a model `a`, named `a@b`.
- The CLI finds the base's output name with `name.split("@")[0]` (`src/backend/cli/index.ts`, in
  `runBuild` and `runRender`), which always gives the root model.
- `loadModel` already loads `rev.basePath` with `loadModel`, so a nested base would load its own
  base in turn once `basePath` points at the parent.
- `loadConstraints` inherits from `constraintsPath(rev.basePath)` only, one level up.
- The viewer's `splitName` splits at the first `@`, `groupModels` builds a flat list of revisions,
  `stepRevision` steps through that flat list, and `diff-mode.ts` fetches the root model as the
  base.
- `targetFor` (`scripts/watch-targets.ts`) handles one level of `revisions/`.

No model or fixture has a `revisions/` folder inside a folder revision yet, so changing the layout
rule breaks nothing.

## Goals / Non-Goals

**Goals:**

- Nesting at any depth, with the same rules at every level.
- One source of truth for a revision's parent: its path.
- Existing models, names, outputs and viewer URLs stay as they are.

**Non-Goals:**

- A diff of a nested revision against Existing, showing all its steps at once. The diff and Diff
  mode compare with the parent only. A cumulative comparison could later be a viewer option.
- Rebuilding nested revisions when a parent changes. That matches today's rule that a base change
  does not rebuild its revisions.
- Nested revisions of a file revision. To have children, a file revision first becomes a folder.
- Reparenting or rebasing tools.

## Decisions

### The parent comes from the path

A nested revision lives at `<parent folder revision>/revisions/<name>.ts` or `<name>/index.ts`, and
imports its parent's `index.ts` as a top-level revision imports its model: `../index.js` from a file
revision, `../../index.js` from a folder revision's `index.ts`.

Alternatives:

- **An explicit `export const parent = "..."`.** This would let a file revision have children.
  But the parent would be named twice, once in the export and once in the import, and the two could
  disagree. It would also need a lookup from that name back to a path.
- **Inferring the parent from the import.** This is fragile. The import is only seen once the
  module has been evaluated, and a revision can also import helpers from a sibling revision.

The path is also how a top-level revision finds its model today, so the rule stays the same at
every level.

### Names join every level with `@`

The name is `model@a@b`. `@` is already reserved: kebab-case names can't contain it, so splitting
on it is safe. The parent's name is everything before the last `@`, and the model is everything
before the first `@`.

`/` was considered and rejected. It would make `out/` names into paths, and the viewer, the
render outputs and `/models.json` would all have to handle subfolders.

### `revisionOf` walks up

`revisionOf(path)` keeps its shape, `{ basePath, model, revision }`, with these changes:

- `basePath` is the direct parent's folder, either the model or a folder revision.
- `model` is the root model's name.
- `revision` is the `@`-joined chain below the model, for example `a@b`.

It finds the chain by walking up `<x>/revisions/` pairs for as long as `<x>` has an `index.ts` and
its parent folder is also named `revisions`. The kebab-case check in `loadModel` runs on each
segment, so the ERROR names the bad one.

`modelName(path)` still returns `${model}@${revision}`. `modelName(basePath)` gives the parent's
output name directly, because the parent is itself either a revision or the model.

### The loader carries the base's name

`LoadedModel.base` gains `name`, set from `modelName(rev.basePath)`. This replaces both
`split("@")[0]` calls in the CLI. The diff file, the diff summary and the render WARNING about a
missing base IFC then name the parent with no special case. `loadModel` already recurses through
`loadModel(rev.basePath)`, so a broken grandparent is reported through the parent's issues. The
storey check compares against the parent.

### Constraints inherit by recursion

When a revision has no constraints file of its own, `loadConstraints(modelPath)` calls
`loadConstraints(rev.basePath)`. It returns that result's groups with `revision: { ownPath }`, so
the "your constraints file can remove it" ERROR still points at the nested revision's own file.
The nearest ancestor with a file wins. A revision's own constraints file is unchanged. It imports
whatever groups it revises (its parent's file, or the model's), as it does now with
`reviseConstraints(base, …)`.

### The viewer builds a tree from names

`groupModels` becomes a tree builder. A `ModelGroup` keeps `base: boolean`, and its `revisions`
become nodes `{ revision, name, built, children }`. The builder makes these nodes from the full
names in `/models.json`. When a parent isn't built, it adds a node with `built: false` so its
children still have a row. These rules follow from it:

- `stepRevision` steps through a depth-first walk and skips unbuilt nodes.
- `defaultName` is the first built entry in that walk.
- `RevisionTree` in `Toolbar.tsx` renders the nodes recursively. A disabled row reuses the
  disabled-Existing pattern. A selection expands every row above it, found from its name's
  prefixes.
- `diff-mode.ts` fetches `/out/<parent name>.building.json` and its IFC, where the parent name is
  the text before the last `@`. The existing per-base cache is keyed by name, so it already keeps a
  parent's JSON and a model's JSON apart.
- `reloadModel` in `engine.ts` refreshes Diff today only when the rebuilt name is the root model
  (`name === currentBaseModel`). It changes to compare with the shown revision's parent name, so a
  rebuilt parent refreshes a nested revision's Diff as a rebuilt model does now.
- The **Revision Diff** tooltip in `Toolbar.tsx` says "against Existing". It changes to name the
  parent, keeping "Existing" for a top-level revision.
- The model picker still groups by the text before the first `@`.

### The watcher loops the revisions step

`targetFor` handles `revisions/<x>` once today. The change makes that a loop. While the next part
is `revisions` and the folder below it is a folder revision with a further `revisions/` part, it
descends a level. The innermost match is the target, and the same rules apply there: a file
revision, a folder revision, a constraints file, or a helper folder that is ignored.

## Risks / Trade-offs

- **[Stale parent in Diff mode]** The viewer diffs against the parent's built JSON in `out/`. If
  the parent was edited but not rebuilt, the diff is against the old parent, while the nested
  revision's IFC was built against the new one. → This happens with a base model today. The build
  writes a `diff.json` computed from both sources fresh. The docs tell authors to rebuild the
  parent first, and `npm run watch` on the model folder rebuilds whichever one they edit.
- **[Deep names]** `model@a@b@c` gets long in file names, URLs and tree rows. → A row shows only
  its own segment. File names stay well under filesystem limits at any realistic depth.
- **[A helper folder named `revisions`]** A folder revision that kept helpers in a folder called
  `revisions/` would now have them read as nested revisions. → None exists today. A folder
  without an `index.ts` is still ignored, and a stray helper file reports a clear load error.
- **[Constraints edits compound]** A nested revision's own constraints file has to revise the
  right ancestor's groups. → The docs say to import the parent's constraints file when it has one.

## Migration Plan

No migration. Existing revisions keep their names and outputs. Nothing is renamed in `out/`, so
viewer links stay valid.
