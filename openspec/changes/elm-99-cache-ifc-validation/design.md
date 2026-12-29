# Design

## Context

`verifyIfc` in `src/backend/cli/run.ts` runs the web-ifc round-trip and `validateIfc` together for
each IFC a build writes. `validateIfc` spawns `uv run validator/validate.py <file>`. `buildContext`
and `buildRevisions` call `runCli` for each context model and revision in turn, so a build of
Elmstead starts uv sixteen times, one after another. Measured on an 18-core laptop (other work
running): 24.6 to 24.9 s for Elmstead and 5.8 to 6.6 s for Williamson Street, cold or warm alike;
about 1.6 s and 0.4 s with the validator stubbed. One run of the validator on the 4.5 kB
`pavement.ifc` takes 1.5 s and on the 430 kB `elmstead.ifc` 1.6 s, so the cost is fixed per file,
not in proportion to the model (see below for where it goes). `tests/ifc.test.ts` asserts that the writer is
deterministic, so an unchanged model gives the same bytes and the same validation.

## Goals / Non-Goals

**Goals:** a warm build that skips the validator for unchanged IFCs; a cold build that pays the
validator's start-up a few times rather than sixteen; output that does not depend on timing; CI
unchanged in what it checks.

**Non-Goals:** caching the round-trip (229 ms for all sixteen files), caching the IFC writer,
worker threads or subprocesses for the TypeScript side of a build, and changing the watcher's
one-build-at-a-time rule.

## Decisions

### The cache key

`sha256(validatorHash + "\n" + sha256(ifcBytes))`, where `validatorHash` is the sha256 of
`validator/validate.py`, `validator/validate.py.lock` and `src/backend/ifc/validate.ts`. The lock
file pins IfcOpenShell and every other package, so hashing it covers an upgrade without spawning uv
to ask for a version, which would cost the very startup being saved. A record holds the issues the
bridge (`validate.ts`) made of the validator's lines, so the bridge is hashed too: a change to which
level counts as an ERROR must not replay a pass recorded under the old reading. The hash is the bytes the build wrote, not the file
read back from disk; "Only the checked bytes are recorded" below is what keeps the validator from checking other bytes than these.

### One file per record, under the output folder

Each record is `<out>/.validate-cache/<key>.json`, holding the result (issues, error and warning
counts), written with `writeFileAtomic`. One file per key needs no locking when several builds
(the watcher and a manual build, or concurrent builds in one process) write at once, and a
truncated or unreadable record is treated as a miss. The cache lives beside the IFCs, so a test's
temporary output folder has its own empty cache. After writing, the folder is pruned to the 500
most recently written records, so it cannot grow without bound as a model is edited; a record is
under 1 kB.

### Only the checked bytes are recorded

The key is made from the bytes the build holds, but the validator opens the file on disk some time
later, and another build of the same model (`npm run build` beside `npm run watch`) can replace that
file in between. Recording the validator's result under the first build's key would then record a
pass for bytes nobody validated, and replay it on a later build of those bytes.

So `validate.py` reads the file once, hashes what it read, validates a copy of those same bytes and
reports the digest as `sha256` on the file's summary line, and `validateCached` records a result only
when that digest equals the hash the key was made from. Validating the copy is what makes the digest
exact: hashing the file and then letting IfcOpenShell open it again by path would leave the same gap.
A file the validator could not read has no digest, and a validator that reports none is not recorded,
so the check fails closed. The cost is one read and one write of a file of about 100 kB.

When the digests differ the build still reports the result for the bytes that were on disk, as it did
before the cache; it only declines to record it.

### Only results with no ERROR are recorded

A result is recorded only when its error count is 0 (a crash, an unparseable line and `could not run
uv` all count as errors). A cached result therefore can only ever say "passed", with the warnings it
had. Replaying warnings keeps a warm build's issues the same as a cold one's.

### Turning it off

`--no-validate-cache` is a CLI flag, and `ELMSTEAD_NO_VALIDATE_CACHE=1` the same through the
environment, which is how CI sets it (workflow-level `env` in `ci.yml`, so every job has it).
`tests/ci-config.test.ts` checks the workflow sets it. A build passes the flag on to the builds of
its context models and revisions.

### Several files per validator run

`validate.py` takes one or more paths. Each printed line carries a `file` field, and each file ends
with its own `SUMMARY`. A file whose validation raises gets an ERROR line and a summary of its own,
so the rest still run; the exit status is 1 when any file had an error. The bridge
(`validateIfcs(paths)`) groups lines by `file`; a line without one belongs to the only file when
there is one (so the old single-file output still parses) and is malformed otherwise. A file left
with no summary is reported as a crash, as before.

### Where a validator run's time goes, and reusing the rules' rewrite

Batching alone saved nothing. Profiling one run: about 1.5 s to start Python and import IfcOpenShell,
then, for every file, about 1.8 s in `ifcopenshell.express.rule_executor.run`, which parses the
schema's generated rules module and has pytest rewrite its asserts each time it is called, before
any rule runs. Twenty IFCs in one run took 25.9 s, as long as twenty runs. So `validate.py` keeps
the first file's rewritten tree, keyed by the rules' source, and hands it to the later files' calls
(`_rewrite_once`, a wrapper on `_pytest.assertion.rewrite.rewrite_asserts`). The rewrite is a pure
function of the source, and parsing, compiling and running the rules still happen per file; the
`ifc-validation` test checks that a good, a broken and an unreadable file give, in one run, exactly
what each gives alone. With it, twenty IFCs in one run took 7.4 s. The wrapper depends on how the
pinned IfcOpenShell calls pytest; a version bump changes the lock file, which invalidates the cache,
and the test above would catch a change in results.

### A long-lived validator per build, not a batching queue

The first version batched: a queue started one run on every path waiting. But a build's IFCs do
not arrive together: the context models, then the model, then its revisions, then theirs, each step
waiting on the last one's validation. That is a chain of runs, each paying the 1.5 s start and the
1.8 s rewrite again, and a cold Elmstead build stayed at about 14 s. So the build keeps up to
`min(4, cores / 2)` long-lived validators (`validate.py --stdin`, reading one path per line and
answering each with its lines and summary as soon as it is done). A file goes to an idle validator,
or starts a new one while there are fewer than the limit, or else waits on the least busy one. Each
validator pays the start and the rewrite once per build. The bridge reads its output line by line:
every line belongs to the oldest file not yet answered, and its summary answers it. If the
validator dies, the file it was on is reported as crashed (with its stderr's last lines) and is not
recorded in the cache; the files queued behind it, which it had not started, are sent to a new
validator, so one IFC that crashes IfcOpenShell fails only its own build, as one run per file did. While a validator has nothing to do its process and pipes are unreferenced, so the CLI
exits when its work is done, and the validator, its stdin closed, exits too.

`validateIfcs(paths)`, one run over several paths, stays for the tests and for running the
validator by hand.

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
- A validator that crashes part way costs a restart for the files queued behind it: they are sent to
  a new validator, which pays the start and the rewrite again. A crash that is not the file's fault
  (the machine out of memory, say) is reported against the file the validator was on.
- Reusing the rules' rewrite reaches into how IfcOpenShell calls pytest. It is guarded by the
  one-run-versus-alone test and by the lock file being part of the cache key.
- Buffering means a context model's lines appear when it and every one before it have finished, not
  as they happen. The build still prints the first context model's lines as soon as it finishes.
