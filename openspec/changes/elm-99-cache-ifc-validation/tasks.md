# Tasks

## 1. Measure

- [x] 1.1 Time `npm run build models/elmstead` and `models/williamson-street`, twice each, before the change

## 2. The cache

- [x] 2.1 Add `src/backend/ifc/validate-cache.ts`: the validator hash, the key, reading and writing a record, pruning
- [x] 2.2 Use it in `verifyIfc`: replay a hit with `cached` on the `valid` line, record only results with no ERROR, keep the round-trip
- [x] 2.3 Add `--no-validate-cache` and `ELMSTEAD_NO_VALIDATE_CACHE=1`; set the variable in `ci.yml` and check it in `tests/ci-config.test.ts`
- [x] 2.4 Unit tests: the key changes with the IFC bytes and with `validate.py`; a failing result is never recorded; a hit skips the validator; the flag and variable bypass the cache
- [x] 2.5 Subprocess test: a second build says `cached` and still checks geometry; the flag and the variable validate afresh
- [x] 2.6 Record a result only for the bytes the validator checked: `validate.py` hashes what it reads, validates a copy of those bytes and reports `sha256`; `validateCached` compares it with the hash it keyed on
- [x] 2.7 Tests: a file replaced between hashing and validation is not recorded; a validator that reports no digest is not recorded; the real validator reports the digest; `--no-validate-cache` reaches every context-model and revision build

## 3. Several files per validator run

- [x] 3.1 `validator/validate.py` takes several paths, tags each line with its file and isolates a file that raises
- [x] 3.2 `validateIfcs` in `src/backend/ifc/validate.ts` groups the output by file; `validateIfc` stays for one file
- [x] 3.3 Profile a run with several files; reuse the EXPRESS rules' assert rewrite across files in `validate.py`
- [x] 3.4 `validate.py --stdin` and a pool of long-lived validators in the bridge, in place of a batching queue
- [x] 3.5 Tests: the fake-uv parser tests for several files; the pool with fake validators (order, size, a crash, the files queued behind a crash, odd lines, uv missing); the real validator on a good, a broken and an unreadable IFC in one run and through the pool, each the same as alone

## 4. Concurrent builds

- [x] 4.1 Resolve and cycle-check every reference first, then build the context models on a pool with buffered, ordered output
- [x] 4.2 Build revisions the same way
- [x] 4.3 Tests: output order is fixed when a later build finishes first; a failing one does not stop the others

## 5. Finish

- [x] 5.1 Update `docs/ifc.md` and `docs/development.md`
- [x] 5.2 Time the builds again, cold (empty cache) and warm
- [x] 5.3 `npm run test:changed`, `npm run typecheck`, `npm run format`, `npx openspec validate --all`
