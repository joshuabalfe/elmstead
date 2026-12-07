# Design

## Context

See proposal.md for why. The groups are one table in `vitest.config.ts` (`GROUPS`), each a vitest
project; `unit` is every file no group names and takes about five seconds. Vitest's `related` resolution
follows static imports across all projects. Checked on this checkout:

| Changed file                               | Test files `vitest related` selects                                |
| ------------------------------------------ | ------------------------------------------------------------------ |
| `src/backend/checks/model.ts`              | 11, including `cli` and `elmstead`                                 |
| `models/examples/example-cottage/index.ts` | 20, including `ifc`, `render`, `plan-vs-3d` and three viewer tests |
| `src/frontend/scene/billboard.ts`          | none                                                               |
| `docs/modelling.md`                        | none (correct)                                                     |

The browser tests build a Vite server from `src/frontend/vite` at run time, `subprocess-cli` runs
`src/backend/cli/index.ts` under `tsx`, and `tests/support/*` and several tests load models and read
`schema/`, `openspec/` and `.github/workflows/ci.yml` by path. None of that is an import.

## Goals / Non-Goals

**Goals:**

- A local command that is usually much faster than `npm test` and is wrong only in the safe direction:
  it may run too much, never too little.
- A selection a developer can read, with a reason per group, so a surprising result can be debugged.
- One table of rules, importable, so CI can adopt it later without rewriting it.

**Non-Goals:**

- Changing the CI matrix, the `scope` job or any group in `vitest.config.ts`.
- Narrowing a group to some of its files. A group is the unit of selection; its files run together.
- Replacing `npm test`, which stays the gate before a commit (AGENTS.md).

## Decisions

**Unit always runs in full.** At about five seconds it is not worth narrowing, and the unit tests include
the by-path readers (`openspec.test.ts`, `ci-config.test.ts`) whose dependencies the import graph
cannot see. _Alternative:_ `--changed` on unit, as first sketched. Rejected: it saves seconds and adds
exactly the blind spot being worked around.

**Three routes, unioned.** (1) Import graph via vitest's related resolution, which also handles a changed
test file and a changed `tests/support/*` file. (2) A scan of test and support files for the changed
path, or its directory when that is a path of at least two segments, as a string; this catches
`loadModel("models/examples/…")` and workflow or schema reads without a rule per model. (3) A rule
table for the rest. _Alternative:_ the rule table alone. Rejected: it must name every model and
every by-path read and would drift; routes 1 and 2 follow the code as it changes.

**Rules are prefix patterns, in one exported table.** Initial rules, each `pattern → groups`:

| Pattern                                                                              | Groups                                                |
| ------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| `docs/`, `openspec/`, `.agents/`, `*.md`                                             | none (unit covers openspec)                           |
| `src/frontend/`                                                                      | every `browser-*`                                     |
| `src/shared/`                                                                        | every `browser-*`, `subprocess-cli`, `ifc-validation` |
| `src/backend/ifc/`, `validator/`                                                     | `ifc-validation`, `subprocess-cli`                    |
| `src/backend/`                                                                       | `subprocess-cli`                                      |
| `scripts/watch*.ts`                                                                  | `ifc-validation` (holds `watch-command`)              |
| `package.json`, `package-lock.json`, `vitest.config.ts`, `tsconfig.json`, `.github/` | everything                                            |

`src/shared/` is the schema, geometry and renderers every output uses, so it selects everything heavy;
the saving there comes from routes 1 and 2 not narrowing it. A pattern may match a rule and still
select more through routes 1 and 2; rules only ever add. A file matched by no rule, import or string
reference and not on the no-effect list selects everything (the fallback).

**Group selection, not file selection.** The selected files from routes 1 and 2 are mapped to the groups
that hold them (`unit` files add nothing, since unit already runs), and whole groups run with
`vitest run --project unit --project <g>…`. _Alternative:_ pass the exact files. Rejected: the CI and
the config think in groups, whole groups keep Chromium start-up amortised, and the group sizes are
small.

**Base is the merge base with `origin/main`**, plus `git diff` against it for tracked files and
`git ls-files --others --exclude-standard` for new ones, so an uncommitted edit counts. `--base <ref>`
overrides it. If the ref does not resolve, run everything and say so. _Alternative:_ `vitest --changed`
itself. Rejected: it has no concept of groups, rules or the fallback.

**Pure selection function, thin command.** `scripts/test-scope.ts` exports the rules and
`selectGroups(changedFiles, repo)` returning groups with reasons; `scripts/test-changed.ts` gathers the
files, calls it, prints the summary and spawns vitest. The function is unit-tested with file lists and
needs no git or vitest.

## Risks / Trade-offs

- [A rule is missing and a heavy regression ships past `test:changed`] → CI still runs every group on
  every code PR and on `main`; AGENTS.md keeps `npm test` as the pre-commit gate; the fallback widens
  rather than narrows; the battle test below measures the miss rate before CI adopts the table.
- [Backend and shared edits select nearly everything, so the saving is small there] → That is the
  honest result of a dependency the graph cannot narrow; the saving is in frontend-only, CLI-only,
  docs, test-only and script changes. The dry run and the battle test show how often each happens, and
  finer rules (for example per-viewer-feature) can follow from evidence.
- [String scan over-selects, for example a directory named in a comment] → Over-selection is the safe
  side; the scan is limited to string literals' paths of two or more segments.
- [Rules rot as directories move] → the consistency test fails a rule that matches no file or names a
  missing group.
- [Local `origin/main` is stale] → The command compares with `origin/main` as fetched and prints the
  base commit it used; it does not fetch.

## Battle test

Before CI adopts the table: (1) replay the selection over the last ~30 merged pull requests' diffs and
record, per PR, groups selected against the full set; (2) inject a deliberate breakage in each area
(a viewer file, a CLI flag, a shared geometry function, a model constant, the validator) and confirm
`test:changed` fails where `npm test` fails; (3) record any miss as a new rule or test, and any
pathological over-selection as a candidate refinement. The results go in the pull request.
