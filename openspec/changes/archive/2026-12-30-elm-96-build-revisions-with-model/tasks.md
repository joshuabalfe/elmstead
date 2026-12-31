## 1. Discovery

- [x] 1.1 Add `revisionsOf(modelPath)` to `src/backend/paths.ts`: the file and folder revisions under `<folder>/revisions/`, in name order, leaving out `*.constraints.ts` and folders without an `index.ts`; unit tests beside `revisionOf`'s.

## 2. CLI

- [x] 2.1 In `runCli`, after a successful `build` or `all` build, build each of the model's revisions by calling `runCli(["build", path])`, log a line for each, and exit 1 if any failed.
- [x] 2.2 Skip the revisions, with one line, when the model's own build reported an ERROR.
- [x] 2.3 Add `--no-revisions`, and turn revisions off for the context models `buildContext` builds; update the usage line.
- [x] 2.4 Check that `render` and `check` do not build revisions, and that `watch` does, through `build`.

## 3. Tests and docs

- [x] 3.1 Extend `tests/fixtures/revised` with a nested revision, and test in `tests/cli-run-revisions.test.ts`: the revisions are built in order, a failing one does not stop the others, a failing model builds none, `--no-revisions`, a revision builds only its own subtree, and a context model's revisions are not built.
- [x] 3.2 Update `docs/development.md` and the revisions section of `docs/modelling.md`, and `docs/getting-started.md` if it tells the reader to build each revision.
- [x] 3.3 Run `npm run test:changed`, `npm run typecheck` and `npm run format`, then `npm run build models/elmstead` and check `/models.json` lists each revision.
