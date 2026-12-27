# Tasks

## 1. Measure

- [x] 1.1 Time `npm run build models/elmstead` and `models/williamson-street`, twice each, before the change

## 2. The cache

- [ ] 2.1 Add `src/backend/ifc/validate-cache.ts`: the validator hash, the key, reading and writing a record, pruning
- [ ] 2.2 Use it in `verifyIfc`: replay a hit with `cached` on the `valid` line, record only results with no ERROR, keep the round-trip
- [ ] 2.3 Add `--no-validate-cache` and `ELMSTEAD_NO_VALIDATE_CACHE=1`; set the variable in `ci.yml` and check it in `tests/ci-config.test.ts`
- [ ] 2.4 Unit tests: the key changes with the IFC bytes and with `validate.py`; a failing result is never recorded; a hit skips the validator; the flag and variable bypass the cache

## 3. Several files per validator run

- [ ] 3.1 `validator/validate.py` takes several paths, tags each line with its file and isolates a file that raises
- [ ] 3.2 `validateIfcs` in `src/backend/ifc/validate.ts` groups the output by file; `validateIfc` stays for one file
- [ ] 3.3 A queue that runs the validator once on every path waiting for it
- [ ] 3.4 Tests: the fake-uv parser tests for several files, and the real validator on a good and a broken IFC in one run

## 4. Concurrent builds

- [ ] 4.1 Resolve and cycle-check every reference first, then build the context models on a pool with buffered, ordered output
- [ ] 4.2 Build revisions the same way
- [ ] 4.3 Tests: output order is fixed when a later build finishes first; a failing one does not stop the others

## 5. Finish

- [ ] 5.1 Update `docs/ifc.md` and `docs/development.md`
- [ ] 5.2 Time the builds again, cold (empty cache) and warm
- [ ] 5.3 `npm run test:changed`, `npm run typecheck`, `npm run format`, `npx openspec validate --all`
