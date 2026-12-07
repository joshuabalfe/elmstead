# Tasks

## 1. Selection core

- [x] 1.1 Change `GROUPS` in `vitest.config.ts` to `as const satisfies Record<string, readonly string[]>` and export `GroupName`; verify `npm run typecheck` passes and `tests/ci-config.test.ts` still passes.
- [x] 1.2 Add `scripts/test-scope.ts`: the rule table and no-effect list in the grammar of design.md, and a pure `selectGroups(changedFiles, { related, references, groups })` returning groups with the route that chose each; verify with fixture-list tests in `tests/test-scope.test.ts` for each rule row, overlapping rows (all union), and a typo'd group failing `npm run typecheck`.
- [x] 1.3 Implement the fallback in `selectGroups` (unclassified file, deleted or renamed-away path with no hit, path outside the repo, configuration files) and the no-effect exemption that never suppresses a route hit; verify with a test per scenario of "A changed-files run", "Documentation changes" and "An unclassified change" in the spec delta, including Markdown under `src/` not being no-effect.
- [x] 1.4 Export `checkRules(rules, groups, files)` and add the consistency tests: a rule with an unknown group, a rule matching no file, a heavy group no rule reaches, and the no-effect list not exceeding the CI `scope` job's pattern each return an error from a fixture, and the real rules, `GROUPS` and `git ls-files` return none.
- [x] 1.5 Run `npm test`, `npm run typecheck` and `npm run format` before committing the group; verify all pass.

## 2. Routes

- [x] 2.1 Add the route 1 resolver in `scripts/test-routes.ts` using vitest's Node API as written in design.md, skipped when the rules already select every heavy group; verify with tests that `src/backend/checks/model.ts` selects `tests/cli.test.ts`, a changed `tests/support/*` file selects the tests that import it, and a nonexistent path is never passed to it, so a vitest upgrade that changes this fails.
- [x] 2.2 Add the route 2 scanner: read each test and support file once, extract non-import string-literal paths of two or more segments into an index, look up each changed path and each directory above it of two or more segments; verify with fixture-tree tests for a directory hit, a single segment that does not hit, an import specifier that does not count, a `./`-prefixed path, and that each file is read once.
- [x] 2.3 Inventory the directories read at run time by the tests and `tests/support/*` (`readdirSync`, `readFileSync` of a variable, `path.join`) and give each a rule with a comment; verify `rg 'readdirSync|path\.join|readFileSync' tests` is covered, row by row, in the pull request description.
- [x] 2.4 Run `npm test`, `npm run typecheck` and `npm run format` before committing the group; verify all pass.

## 3. Command

- [x] 3.1 Add `scripts/test-changed.ts` with git gathering and the vitest spawn behind injectable functions: `git -C <root>` with argument arrays and no shell, `--base` verified with `git rev-parse --verify --end-of-options <ref>^{commit}`, `--name-status -z --no-renames` plus untracked files, paths normalised to repo-root-relative, one vitest process with every selected `--project`, vitest's exit status propagated; verify with the next task's tests.
- [x] 3.2 Add `tests/test-changed.test.ts` using a temporary git repository (init, commit, branch, edit, add an untracked file, delete, rename): committed plus uncommitted plus untracked collection; an unresolvable base, `--output=/tmp/x` and `a;b` select everything and write nothing; a git failure selects everything and is not "no change"; an empty diff on an old base says so; `--dry-run` calls the injected spawn zero times; a `src/frontend/` edit spawns one process with the expected `--project` flags; a failing vitest and an unknown project exit non-zero.
- [x] 3.3 Add the `test:changed` script to `package.json`; verify `npm run test:changed -- --dry-run` prints the base, files, groups and reasons on a temporary repository with a `src/frontend/` edit.
- [x] 3.4 Document it: the commands block and a tests-table row for `tests/test-scope.test.ts` and `tests/test-changed.test.ts` in `docs/development.md`, how the selection works and when to run `npm test` instead, that git-ignored files are not counted, and one line in the `AGENTS.md` Commands block saying `npm test` stays the pre-commit gate; verify each documented command runs as written.
- [x] 3.5 Run `npm test`, `npm run typecheck` and `npm run format` before committing the group; verify all pass.

## 4. Battle test (run by the implementer, reported in the pull request)

- [ ] 4.1 Replay the selection over the most recent 30 merged pull requests with `--base` set to each merge base; verify the pull request description has per-PR selected-against-total groups, the median and worst case, and whether CI's result agrees with each selection.
- [ ] 4.2 Inject a breakage in each of a viewer file, a CLI flag, a shared geometry function, a model dimension and the validator; verify `test:changed` fails wherever `npm test` does, and that every miss became a rule or a test and the step was re-run until no miss remained.
- [ ] 4.3 Measure whether route 1 selects any group that routes 2 and 3 do not, and the wall-clock time of a viewer-only change against `npm test`; verify the numbers are in the pull request description, and drop route 1 if it never adds a group.
- [ ] 4.4 Run `npm test`, `npm run typecheck`, `npm run format:check` and `npx openspec validate --all`; verify all pass and the working tree is clean.

## Workflow follow-up

- Archive the change after review.
- Scope the CI matrix with the same table in a separate change, only once 4.2 shows zero misses.
