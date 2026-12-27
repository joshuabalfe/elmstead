# Design

## Context

`verifyIfc` in `src/backend/cli/run.ts` runs the web-ifc round-trip and `validateIfc` together for
each IFC a build writes. `validateIfc` spawns `uv run validator/validate.py <file>`. `buildContext`
and `buildRevisions` call `runCli` for each context model and revision in turn, so a build of
Elmstead starts uv sixteen times, one after another. Measured on an 18-core laptop (other work
running): 24.6 to 24.9 s for Elmstead and 5.8 to 6.6 s for Williamson Street, cold or warm alike;
about 1.6 s and 0.4 s with the validator stubbed. One run of the validator on the 4.5 kB
`pavement.ifc` takes 1.5 s and on the 430 kB `elmstead.ifc` 1.6 s, so the cost is starting Python
and loading IfcOpenShell's validator, not validating. `tests/ifc.test.ts` asserts that the writer is
deterministic, so an unchanged model gives the same bytes and the same validation.

## Goals / Non-Goals

**Goals:** a warm build that skips the validator for unchanged IFCs; a cold build that starts the
validator a few times rather than sixteen; output that does not depend on timing; CI unchanged in
what it checks.

**Non-Goals:** caching the round-trip (229 ms for all sixteen files), caching the IFC writer,
worker threads or subprocesses for the TypeScript side of a build, and changing the watcher's
one-build-at-a-time rule.

## Decisions

### The cache key

`sha256(validatorHash + "\n" + sha256(ifcBytes))`, where `validatorHash` is the sha256 of
`validator/validate.py` followed by `validator/validate.py.lock`. The lock file pins IfcOpenShell
and every other package, so hashing it covers an upgrade without spawning uv to ask for a version,
which would cost the very startup being saved. The hash is the bytes the build wrote, not the file
read back from disk.

### One file per record, under the output folder

Each record is `<out>/.validate-cache/<key>.json`, holding the result (issues, error and warning
counts), written with `writeFileAtomic`. One file per key needs no locking when several builds
(the watcher and a manual build, or concurrent builds in one process) write at once, and a
truncated or unreadable record is treated as a miss. The cache lives beside the IFCs, so a test's
temporary output folder has its own empty cache. After writing, the folder is pruned to the 500
most recently written records, so it cannot grow without bound as a model is edited; a record is
under 1 kB.

### Only results with no ERROR are recorded

A result is recorded only when its error count is 0 (a crash, an unparseable line and `could not run
uv` all count as errors). A cached result therefore can only ever say "passed", with the warnings it
had. Replaying warnings keeps a warm build's issues the same as a cold one's.

### Turning it off

`--no-validate-cache` is a CLI flag, and `ELMSTEAD_NO_VALIDATE_CACHE=1` the same through the
environment, which is how CI sets it (workflow-level `env` in `ci.yml`, so every job has it) and how
a nested `runCli` inherits it without the flag being threaded through. `tests/ci-config.test.ts`
checks the workflow sets it.

### Several files per validator run

`validate.py` takes one or more paths. Each printed line carries a `file` field, and each file ends
with its own `SUMMARY`. A file whose validation raises gets an ERROR line and a summary of its own,
so the rest still run; the exit status is 1 when any file had an error. The bridge
(`validateIfcs(paths)`) groups lines by `file`; a line without one belongs to the only file when
there is one (so the old single-file output still parses) and is malformed otherwise. A file left
with no summary is reported as a crash, as before.

A module-level queue batches calls: `queueValidation(path)` adds the path, and when no validator is
running it starts one on everything queued. Calls made while it runs wait for the next run. One run
at a time keeps memory and cores for the TypeScript side; since the time is startup, the batches
are what matter.

### Concurrent context models and revisions, ordered output

`buildContext` first resolves every reference and checks it for a cycle, recording the issue for
each that fails, then builds the rest with a pool of `os.availableParallelism()` at once. Each build
gets its own `CliIo` whose lines are buffered (stdout and stderr in one list, in the order written).
A buffer is flushed when every build before it has flushed, so lines come out in reference order.
The issues for failed builds are added in reference order once all have finished, so the issue list
matches the sequential build's. `buildRevisions` does the same for revisions.

The concurrency is within one Node process: the web-ifc calls are synchronous, so what overlaps is
one model's IFC being written while the validator (a subprocess) checks another's. A nested
revision builds its own revisions with its own pool, so a pool never waits on itself. Two context
models that share a context model of their own build it twice, as before; the writes are atomic and
the second validation is a cache hit.

## Risks / Trade-offs

- A cached pass outliving an IfcOpenShell change outside the lock (a different Python, say) would
  hide a new finding; CI never reads the cache, so it would be caught there.
- A batched run that crashes part way reports every file it had not finished as crashed, where one
  run per file would have isolated the crash; those files are not recorded, so the next build
  validates them again.
- Buffering means a context model's lines appear when it and every one before it have finished, not
  as they happen. The build still prints the first context model's lines as soon as it finishes.
