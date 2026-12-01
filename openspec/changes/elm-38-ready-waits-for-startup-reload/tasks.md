# Tasks

## 1. Make ready wait

- [x] 1.1 Add a test that fails first: publish a model, send the rebuild notice from the test while the page is fetching that model's IFC (route the request and call `server.hot.send` with `IFC_EVENT`), and expect that once `__elmsteadReady` is set the room label hook has rooms and the status does not say loading; `npx vitest run` on it fails.
- [x] 1.2 Move the pre-start notice queue from `App.tsx` into `reloadModel`/`start()` in `engine.ts`, and make `start()` replay it, wait for `viewChain` to stop changing, wait two frames and then set the flag; the test from 1.1 passes and `npm run typecheck` passes.
- [x] 1.3 Add a test that a notice after ready leaves the flag set, and that a reload which fails during startup still lets the flag be set; `npx vitest run` on the viewer tests passes.

## 2. Docs and checks

- [x] 2.1 Update `docs/rendering.md` where it says when `__elmsteadReady` is set, if it does; `npm run format:check` passes.
- [ ] 2.2 Run the viewer-presentation tests several times on a loaded machine without the #116 wait (temporarily) to confirm the flake is gone from the viewer side, then `npm test`, `npm run typecheck`, `npm run format` and `npx openspec validate --all` pass.
