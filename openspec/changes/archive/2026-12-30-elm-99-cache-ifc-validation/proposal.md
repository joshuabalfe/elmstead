# Proposal

## Why

`npm run build models/elmstead` takes about 25 s for its 16 IFCs (ten context models, the model
and five revisions), and about 1.6 s with the IfcOpenShell validator stubbed out: nearly all of the
time is `uv run validator/validate.py`, started once per IFC, one after another, and most of each
run is starting Python and loading IfcOpenShell (a 4.5 kB IFC takes 1.5 s, a 430 kB one 1.6 s).
The IFC writer is deterministic, so a rebuild that changes one model revalidates fifteen files that
are byte for byte the ones already validated. `npm run watch` runs the whole build on every save,
so this is the cost of every edit.

## What Changes

- `build` (and `all`) keeps a validation cache under the output folder, `out/.validate-cache/`,
  keyed by a hash of the IFC's bytes and of the validator itself (`validator/validate.py`, its
  lock file, which pins IfcOpenShell, and `src/backend/ifc/validate.ts`, which reads its lines). An IFC whose key has a recorded result is not revalidated;
  its `valid` line says `cached`. Only a result with no ERROR is recorded, so a cached result can
  never hide a failure.
- The geometry round-trip still runs on every build: it is cheap and is not cached.
- `--no-validate-cache`, or `ELMSTEAD_NO_VALIDATE_CACHE=1`, validates every IFC and neither reads
  nor writes the cache. CI sets the variable, so CI validates every file.
- `validator/validate.py` takes several IFC paths, or reads them from stdin, validating each in one
  Python process and reusing the EXPRESS rules it prepared for the first; a build keeps up to four
  such validators running rather than starting one per IFC.
- The context models a model refers to, and the revisions of a model, are built concurrently
  (after the cycle check, at most as many at once as the machine has cores). Each one's lines are
  held back and printed in the order the sequential build printed them, so the output is the same
  whatever finishes first.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ifc-verification`: IfcOpenShell validation results are cached by content, can be turned off,
  and the validator checks several files per run.
- `cli`: context models and revisions build concurrently with output in a fixed order; the
  `--no-validate-cache` flag.
- `dev-loop`: a watch rebuild does not revalidate the IFCs that did not change.

## Impact

- `src/backend/ifc/validate.ts` (several paths per run, a batching queue),
  a new `src/backend/ifc/validate-cache.ts`, `src/backend/cli/run.ts` (the cache in `verifyIfc`,
  the concurrent context and revision builds with ordered output), `validator/validate.py`
  (several paths; the lock file is unchanged, as the dependencies are).
- `.github/workflows/ci.yml` sets `ELMSTEAD_NO_VALIDATE_CACHE=1`.
- `out/.validate-cache/` is new, under the git-ignored `out/`.
- Docs: `docs/ifc.md` (validation), `docs/development.md` (build timing, the dev loop).
