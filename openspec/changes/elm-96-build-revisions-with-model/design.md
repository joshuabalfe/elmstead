# Design

## Context

`runCli` builds a model's context models first by calling itself with `build` on each (`buildContext` in
`src/backend/cli/run.ts`), with a `stack` of the models being built to catch cycles. A revision is a
model of its own: `loadModel` loads its base in the same process, and `runBuild` writes
`out/<model>@<revision>.*`, so building one needs nothing from the base's files. The rules for what is a
revision (`revisionOf` in `src/backend/paths.ts`) and for which files belong to one
(`scripts/watch-targets.ts`) already exist; nothing lists a model's revisions.

## Goals / Non-Goals

**Goals:** after `npm run build models/elmstead`, `out/` holds every revision the viewer's tree offers.

**Non-Goals:** rendering revisions (a 3D snapshot per revision is slow, and `all` already leaves context
models unrendered); changing which file saves `watch` reacts to.

## Decisions

- **Build, not render, for `all`.** The same line as context models: `all` renders the model it was
  given. Rejected: rendering every revision, which multiplies the Chromium work for pictures nobody asked
  for. A revision's plan and Diff pictures stay one `npm run all <revision>` away.
- **After the model, not before.** A revision's ERROR cannot stop the model's own output, and a model that
  does not build has revisions that cannot load (`the revision's base did not validate`), so they are
  skipped with one line instead of one failure each.
- **Discovery is a helper `revisionsOf(modelPath)`** in `src/backend/paths.ts`, beside `revisionOf`, its
  inverse: it lists the entries of `<folder>/revisions/` that `revisionOf` would accept, sorted by name.
  A path that is not a folder model or folder revision has none. Rejected: reusing `watch-targets`, which
  maps a changed file to a target and lists nothing.
- **Recursion is `runCli(["build", revisionPath])`.** A revision built this way builds its own
  revisions by the same rule, which gives nested revisions and building a revision's subtree without a
  second mechanism. The cost is that each revision's IFC is verified separately; there is nothing to share
  between two IFCs.
- **A revision does not rebuild its context.** A revision carries its base's `context`, so each revision would
  build every context model again before itself. The model has just built them, so the cascade passes an
  `contextBuilt` argument of `runCli` to each revision (not a command-line flag, so a user cannot skip the
  context build by accident).
- **A context model does not cascade.** `buildContext` passes an internal option that switches revisions
  off for the call, because a reference to `model@revision` is rejected today (`a context model's revision
is not supported yet`) and building a neighbour's revisions would do work no one can see. The
  `--no-revisions` flag is the user's switch and reaches the whole run.
- **Exit status and order.** The run collects every revision's status and exits 1 if any is non-zero, so a
  CI step shows one red build but all revisions' output.

## Risks / Trade-offs

- [`build models/elmstead` is slower, by one build per revision, five today] → `--no-revisions`, and
  `watch` pays it too, on a base save, so it never leaves revisions stale; a revision save builds only that
  revision and its nested ones.
- [A revision shared with another model's folder is built twice] → none exists: a revision lives under
  exactly one `revisions/` folder.
- [A broken scratch revision turns `npm run build models/<model>` red] → the ERROR names it, the other
  outputs are written, and the user can pass `--no-revisions`.
