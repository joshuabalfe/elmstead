# Tasks

## 1. Selection function

- [ ] 1.1 Add `scripts/test-scope.ts` with the exported rule table and a pure `selectGroups(changedFiles, repo)` that returns groups with the route that chose each; verify with `npm run typecheck`.
- [ ] 1.2 Implement route 1 (import graph via vitest's related resolution, covering changed test and support files) and route 2 (string-path scan of test and support files); verify with unit tests in `tests/test-scope.test.ts` on a fixture tree.
- [ ] 1.3 Implement the fallback (unclassified file, unresolved base, configuration files select everything) and the no-effect list; verify with tests for each scenario in the spec delta.
- [ ] 1.4 Add the consistency test that every rule names a group in `GROUPS` and matches at least one file; verify it fails when a rule names a missing group or a deleted directory.

## 2. Command

- [ ] 2.1 Add `scripts/test-changed.ts`: resolve the base (merge base with `origin/main`, `--base` override), collect committed, uncommitted and untracked files, print the summary, then run `vitest run --project unit --project <g>…`; verify by running it on this branch.
- [ ] 2.2 Add `--dry-run` printing files, groups and reasons and running nothing; verify with a test that the dry run spawns no vitest process.
- [ ] 2.3 Add the `test:changed` script to `package.json`; verify `npm run test:changed -- --dry-run` works and, on an unresolvable `--base`, selects every group and says why.
- [ ] 2.4 Document the command in `docs/development.md` (commands list, how the selection works, when to run `npm test` instead); verify the documented commands run as written.

## 3. Battle test

- [ ] 3.1 Replay the selection over the last 30 merged pull requests and record selected against total groups per PR; verify the table is in the pull request description.
- [ ] 3.2 Inject a breakage in each of a viewer file, a CLI flag, a shared geometry function, a model constant and the validator; verify `test:changed` fails wherever `npm test` does, and record any miss as a rule or test.
- [ ] 3.3 Run `npm test`, `npm run typecheck`, `npm run format` and `npx openspec validate --all`; verify all pass.

## Workflow follow-up

- Archive the change after review.
- Consider scoping the CI matrix with the same table once the battle test shows no misses.
