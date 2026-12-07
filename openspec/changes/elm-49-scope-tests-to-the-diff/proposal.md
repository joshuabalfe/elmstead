# Proposal

## Why

`npm test` runs every test file, and the heavy groups (thirteen `browser-*` projects, `subprocess-cli`
and `ifc-validation`) take minutes and need Chromium and uv. Most changes touch a small part of the repo,
yet the only faster local loop is `npm run test:unit`, which skips the heavy groups entirely and so
can miss a viewer or CLI regression. CI already skips the heavy groups for docs-only pull requests
(the `scope` job); nothing does the same for a local branch, or for the changes in between.

Vitest's own `--changed` / `related` follows the static import graph, and in this repo that graph misses
most of what the heavy groups depend on: the browser tests serve the viewer through a Vite dev server,
`subprocess-cli` runs the CLI under `tsx`, and several tests read models, schemas and workflow files by
path. Measured on this checkout, `vitest related src/frontend/scene/billboard.ts` selects no tests at all.
A bare `--changed` run would skip the tests that matter and report green.

## What Changes

- Add `npm run test:changed`: it works out the files changed on the branch since it left `main`
  (committed, uncommitted and untracked), decides which heavy groups they can affect, and runs the
  `unit` project in full plus only those groups.
- The decision combines three sources, so that no single blind spot decides alone:
  - the import graph, through vitest's related-file resolution, for tests that import a changed file;
  - a textual scan for tests that name a changed file or its directory by path (models, schema, workflow
    files);
  - a small table of path rules for dependencies neither can see, such as `src/frontend/**` → the
    `browser-*` groups and `validator/**` → `ifc-validation`.
- A changed file that none of these classifies, or a base that cannot be resolved, runs everything.
  The command never narrows on a guess.
- `npm run test:changed -- --dry-run` prints the changed files, the groups chosen and the reason for
  each, and runs nothing, so the selection can be checked before it is trusted.
- The unit project always runs in full: it takes about five seconds, so narrowing it saves nothing and
  would add the import graph's blind spots to the cheap tests.
- Add a consistency test that every group the rules name exists in the config, that every rule matches
  a tracked file, and that every heavy group is reached by some rule, so the table cannot rot quietly.
- Deleted and renamed files, git failures and an unsafe `--base` all select everything; they never read
  as "no change".

CI is **not** changed: the matrix still runs every group on `main` and on every pull request that
touches code. Once the local selection has been battle-tested, the same table can scope the CI matrix.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `test-grouping`: adds requirements that a changed-files run selects groups from the diff and always
  runs the unit project; selects dependencies the import graph cannot see; falls back to every group
  when it cannot classify a change; can be inspected with `--dry-run`; reports vitest's result; and has
  its path rules checked against the config. No existing requirement changes. The CI `scope` job that
  this mirrors has no spec and is not described by this change.

## Impact

- New: `scripts/test-changed.ts` (the command) and `scripts/test-scope.ts` (the rules and the pure
  selection function), `tests/test-scope.test.ts`.
- New: `scripts/test-routes.ts` (the import-graph resolver and the string-reference scanner),
  `tests/test-routes.test.ts` and `tests/test-changed.test.ts`.
- Changed: `package.json` (`test:changed` script), `docs/development.md` (commands, the tests table and a
  short section on how the selection works and when to run the full suite), the `AGENTS.md` Commands
  block (one line; `npm test` stays the pre-commit gate), `tests/ci-config.test.ts` (one type annotation)
  and `vitest.config.ts` (group names typed, and the `unit` and `browser-` names exported).
- `.github/workflows/ci.yml` is unchanged. No schema, model, IFC or viewer
  output changes, so no pictures are needed in the pull request.
- No new dependencies: the import graph comes from the pinned vitest's Node API.
- Rollback: delete the three scripts, the three tests, the `package.json` entry and the doc lines, and
  revert the changes to `vitest.config.ts` and `tests/ci-config.test.ts`; nothing else depends on them.
