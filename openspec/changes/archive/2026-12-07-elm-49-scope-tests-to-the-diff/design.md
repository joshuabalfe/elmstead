# Design

## Context

See proposal.md for why. The groups are one table in `vitest.config.ts` (`GROUPS`), each a vitest
project; `unit` is every file no group names. Vitest's related-file resolution follows static imports
across all projects. Measured on this checkout with vitest 5.1.1 and its default
`experimental.recordDependencies: false`; treat the numbers as a snapshot:

| Changed file                               | Test files `vitest related` selects                                |
| ------------------------------------------ | ------------------------------------------------------------------ |
| `src/backend/checks/model.ts`              | 11, including `cli` and `elmstead`                                 |
| `models/examples/example-cottage/index.ts` | 20, including `ifc`, `render`, `plan-vs-3d` and three viewer tests |
| `src/frontend/scene/billboard.ts`          | none                                                               |
| `docs/modelling.md`                        | none (correct)                                                     |

The browser tests build a Vite server from `src/frontend/vite` at run time, `subprocess-cli` runs
`src/backend/cli/index.ts` under `tsx`, and `tests/support/*` and several tests load models and read
`schema/`, `openspec/` and `.github/workflows/ci.yml` by path. None of that is an import. Two
consequences shape the rules below: `tests/snapshot.test.ts` (in `ifc-validation`) drives the viewer
through `tests/support/viewer-page.ts`, so a viewer change reaches that group too; and Chromium is
launched once per test file (`useViewer` in `beforeAll`), not once per group.

## Goals / Non-Goals

**Goals:**

- A local command that is usually much faster than `npm test` and is wrong only in the safe direction:
  it may run too much, never too little.
- A selection a developer can read, with a reason per group, so a surprising result can be debugged.
- One table of rules, importable, so CI can adopt it later without rewriting it.

**Non-Goals:**

- Changing the CI matrix, the `scope` job or any group in `vitest.config.ts`. The one exception is a
  type-only edit to `GROUPS` (below).
- Narrowing a group to some of its files. A group is the unit of selection; its files run together.
- Replacing `npm test`, which stays the gate before a commit (AGENTS.md).

## Decisions

**Unit always runs in full.** At about five seconds (measured 2026-12-07) it is not worth narrowing,
and the unit tests include the by-path readers (`openspec.test.ts`, `ci-config.test.ts`) whose
dependencies the import graph cannot see. _Alternative:_ `--changed` on unit. Rejected: it saves
seconds and adds exactly the blind spot being worked around.

**Four routes, unioned:** a rule, a test file a group names, a string reference and an import. The last three look at the tests:

1. _Import graph._ The resolver calls vitest's Node API, the only way to list related specs without
   running them: `createVitest("test", { related: files, watch: false, run: false })`, then
   `getRelevantTestSpecifications()`, mapping each spec's project name to a group, then `close()`.
   `vitest related` runs the tests and `vitest list` has no `--related` option, so neither is used;
   internal vitest chunks are never imported. A test pins the contract (below) so a vitest bump that
   changes it fails loudly. Route 1 also handles a changed test or `tests/support/*` file. It is skipped
   when the rules already select every heavy group, and its input is only files that still exist.
2. _String references._ The scanner reads each test and support file once and builds an index from the
   string literals that are repo paths of two or more segments. It is a small tokenizer, not regular
   expressions, so a quote inside a regex literal or a `//` inside a string cannot hide the literal after
   it. Module specifiers (`from`, `import`, `import()` and `require()`) are not paths, and the same pass
   collects the relative ones for the import graph between support files. A template literal with `${}`
   names the directory before its first `${`, when that is a path. (The TypeScript compiler API is not
   used: 7.x is the native port and its JS API is not relied on.) A changed path
   hits when a literal equals it, or equals a directory above it that has two or more segments
   (`models/elmstead` for `models/elmstead/ground/walls.ts`), matched on whole path segments after
   normalising a leading `./`. Tests name a model by its directory, so the immediate parent alone would
   never find a file below it. A single segment (`src`, `models`) is too broad to count. Imports are
   already excluded, so an ancestor like `src/shared` is only named by a test that really uses the
   path. A support file stands for every test that imports it. Each changed file is then a lookup in
   the index.
3. _Rules._ A table for what neither route can see.

_Alternative:_ the rules alone. Rejected: they must name every model and every by-path read and would
drift. Routes 1 and 2 follow the code as it changes. Route 2 is best effort: it cannot see a path built
at run time (`path.join("models", name)`, `readdirSync`). The tests that do read directories
(`openspec.test.ts`, `ci-config.test.ts`, `frontend-boundaries.test.ts`, `tests/support/cli.ts`) are
inventoried in the tasks and each directory they read gets a rule, so the gap is closed by a rule
rather than hoped away.

**Rules: one grammar, all matching rows unioned.** Repo-relative POSIX paths. A pattern is a directory
prefix (ends with `/`), an exact file, or a root-level extension glob (`*.md` matches Markdown files in
the repo root only). Every row that matches a file contributes; there is no precedence. Initial rows:

| Pattern                                                                              | Groups                                                                     |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| `src/frontend/`                                                                      | every `browser-*`, and `ifc-validation` (`snapshot`)                       |
| `src/shared/`                                                                        | every `browser-*`, `subprocess-cli`, `ifc-validation`                      |
| `src/backend/ifc/`, `validator/`                                                     | `ifc-validation`, `subprocess-cli`                                         |
| `src/backend/`                                                                       | `subprocess-cli`                                                           |
| `scripts/watch.ts`, `scripts/watch-queue.ts`, `scripts/watch-targets.ts`             | `ifc-validation`: `watch-command.test.ts` runs the watcher in a subprocess |
| `tests/__snapshots__/`                                                               | none: classified, and only unit tests use snapshots                        |
| `package.json`, `package-lock.json`, `vitest.config.ts`, `tsconfig.json`, `.github/` | everything                                                                 |

`src/shared/` is the schema, geometry and renderers every output uses, so it selects everything heavy.
The saving there comes from `docs/`, tests and viewer changes, not from `src/shared/`.

**No-effect list, separate from the rules.** `docs/`, `openspec/`, `.agents/` and root-level `*.md`.
It exempts a file from the fallback only: such a file selects nothing by itself, but routes 1 and 2
still apply, so a doc a heavy test names by path still selects that test's group. It is narrower than
the CI `scope` job's `\.md$` on purpose (a Markdown fixture under `src/` or `models/` is not
documentation). A consistency test asserts that every path the list matches is also docs-only to CI's
regex, so the two copies cannot drift in the unsafe direction.

**A file that nothing classifies selects everything.** That is a file with no rule match, no route 1 or 2
hit and not on the no-effect list. So does a deleted or renamed-away path with no rule or reference
hit (route 1 cannot resolve a file that no longer exists), a path outside the repo root, and any git
failure or unparseable output.

**Group names are typed.** `GROUPS` in `vitest.config.ts` becomes
`as const satisfies Record<string, readonly string[]>` with `export type GroupName = keyof typeof GROUPS`,
so a typo in a rule is a compile error. The one convention kept is the `browser-` name prefix, used by
the `browser-*` wildcard; the consistency test fails if a group is neither `browser-*` nor named in a
rule, so a group with a different name cannot be silently missed.

**Group selection, not file selection.** Whole groups run in a single process:
`vitest run --project unit --project <g>…`, so the groups share one worker pool; the command never loops
a process per group. The justification is simplicity and agreement with CI and the config, which select
by group. It is not Chromium start-up, which is per file. _Alternative:_ pass exact test files.
Possible later if the battle test shows groups are too coarse; it would need a file-to-group guard so
an unclassified file still selects everything.

**Base and diff.** The base is the merge base of `HEAD` and `origin/main`; `--base <ref>` overrides it.
Git runs through `spawn` with an argument array, never a shell, with `-C <repo root>` from
`git rev-parse --show-toplevel`. A ref is accepted only after
`git rev-parse --verify --end-of-options <ref>^{commit}`; one that fails (including one that starts with
`-`) selects everything and says why. Files come from `git diff --name-status -z --no-renames <base>`
(so a rename is a delete plus an add) plus `git ls-files --others --exclude-standard -z`, split on NUL,
normalised to repo-root-relative paths. Git-ignored files are not counted; the docs say so. "No change"
means git succeeded and listed nothing; when the base is an ancestor of or equal to `HEAD` and the list
is empty, the summary says so. The command prints the base commit it used and never fetches.
_Alternative:_ `vitest --changed`. Rejected: it has no concept of groups, rules or the fallback.

**Layout: a pure core, thin edges.**

- `scripts/test-scope.ts`: the rules and no-effect list, `selectGroups(changedFiles, { related,
references, groups })` returning groups with reasons, and `checkRules(rules, groups, files)`. No I/O.
  It holds the rules the CI `scope` job may later adopt, hence the name.
- `scripts/test-routes.ts`: the route 1 resolver (vitest Node API) and the route 2 scanner, which reads
  each file once into the index.
- `scripts/test-changed.ts`: git gathering and the vitest spawn, both behind injectable functions; prints
  the summary; exits with vitest's status, and non-zero with a message if vitest cannot start or a
  selected project does not exist.

## Risks / Trade-offs

- [A rule is missing and a heavy regression ships past `test:changed`] → CI still runs every group on
  every code PR and on `main`; AGENTS.md keeps `npm test` as the pre-commit gate; the fallback widens
  rather than narrows; the battle test requires zero misses before CI adopts the table.
- [Backend and shared edits select nearly everything, so the saving is small there] → That is the
  honest result of a dependency the graph cannot narrow; the saving is in frontend-only, docs-only,
  test-only and script changes. The battle test records how often each happens.
- [Route 1 costs a second vitest start-up] → Skipped when the rules already select every heavy group;
  the battle test compares wall-clock time with `npm test`, and whether route 1 ever adds a group the
  other routes miss. If it never does, route 1 and its Node API dependency are dropped.
- [Route 2 over-selects on a directory named in a comment or string] → Over-selection is the safe side.
- [Route 2 under-selects on a run-time-built path] → Dynamic reads are inventoried and given rules.
- [Rules rot as directories move] → the consistency test fails a rule that matches no tracked file, a
  rule naming a missing group, and a heavy group that no rule reaches.
- [Local `origin/main` is stale] → The base commit is printed; the command does not fetch.

## Battle test

Before CI adopts the table, the implementer runs and reports in the pull request:

1. Replay the selection over the most recent 30 merged pull requests, using `--base` with each PR's
   merge base. Per PR record selected against total groups and whether CI's result agrees with the
   selected groups' result. Report the median and worst case.
2. Inject a deliberate breakage in each of a viewer file, a CLI flag, a shared geometry function, a
   model dimension (for example a wall length in `models/examples/example-cottage/index.ts` that a plan
   or snapshot test measures) and the validator. `test:changed` must fail wherever `npm test` fails.
3. Every miss becomes a rule or a test and the step is re-run until none remain. Zero misses is the bar
   for scoping CI.
4. Measure whether route 1 selects any group that routes 2 and 3 do not, over step 1's PRs.
