# Tasks

## 1. Before state

- [x] 1.1 Record the file sets `npm test` and `npm run test:fast` run today (run logs or `--reporter=json`).

## 2. Single source

- [x] 2.1 Add `vitest.config.ts` with the exported `GROUPS` table (the eleven named groups verbatim, plus `toolchain`) and derived projects, `rest` including everything else with default excludes preserved.
- [x] 2.2 `package.json`: `test:fast` becomes `vitest run --project rest`.
- [x] 2.3 `ci.yml`: matrix args become `--project <name>`; add the `toolchain` group; drop rest's `--exclude` block.

## 3. Consistency test

- [x] 3.1 Rewrite `tests/ci-config.test.ts` to import `GROUPS`: matrix names == project names; the projects partition every test file; named files exist. Delete the exclude-list comparisons and `NEED_UV_OR_CHROMIUM`.
- [x] 3.2 Verify it fails on a misnamed matrix group and on a file in two groups (temporary edits, reverted).

## 4. Acceptance and docs

- [x] 4.1 Compare before/after file sets: `npm test` identical (54 files), `test:fast` identical (36 files).
- [x] 4.2 Update `docs/development.md`'s CI section (the table replaces the three-list rule).
- [x] 4.3 `npm test`, `npm run typecheck`, `npm run format` and `npx openspec validate --all --strict` pass; CI fast + every full shard green.

## Verification record

Re-baselined on the merged `origin/main` (the #85/#86/#87 archives and #89's revision tree): the
suite is now **54 files**, not the plan's 52 — `tests/storeys.test.ts` (ELM-25) and
`tests/winder.test.ts` (ELM-29) joined `rest`. The eleven matrix groups and the 18-flag `test:fast`
exclude list were otherwise unchanged.

- Before state (`vitest list --filesOnly`, with today's 18 `--exclude` flags for fast): 54 files
  full, 36 fast.
- After state (`vitest list --filesOnly`, and `--project rest`): the same 54 files across 13
  projects (rest 36, toolchain 4, the eleven named groups 14), and the same 36 fast files.
  Both sets byte-identical after stripping the project-name prefix.
- Test-can-fail: renaming the matrix's `toolchain` group to `toolchain-x` fails "has a matrix group
  for every project"; adding `tests/cli.test.ts` to `toolchain` as well fails "names no file twice".
  Both edits reverted; the test passes 3/3 again.
- Full gate (local): `npm test` 54 files / 674 tests; `npm run test:fast` 36 files / 486 tests;
  typecheck, format and `openspec validate --all --strict` (13/13) green. CI runs after push.
- CI (run 46419607844, commit 84d78e5): scope, fast and all 13 full shards pass. rest dropped to
  44 s with the toolchain files moved out; the new toolchain shard runs 1 m 32 s.
- Archived on the open branch (462853e): `test-grouping` synced to `openspec/specs/` (3
  requirements), change moved to `archive/2026-11-30-elm-26-single-source-test-groups`.
- Post-merge with main's #84 (furniture) and #90: the three new furnishing test files landed in
  rest with no list edits — 57 files / 39 rest. Full gate re-run green: 57 files / 790 tests,
  typecheck, format, strict 14/14. A local run of the pre-existing `viewer-hot-reload` walk/watcher
  race failed intermittently (passes alone, fails without the projects config too — unrelated to
  this change); the final full run was clean.
