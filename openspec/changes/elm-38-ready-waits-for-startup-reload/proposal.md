# Proposal

## Why

`window.__elmsteadReady` is how snapshots and the viewer tests know the model is drawn, but it can
be set while the model is being loaded a second time. The viewer dev server tells open pages when
an IFC is rebuilt. An event that arrives while the first load is still running is held by
`App.tsx` and replayed the moment `start()` returns. `start()` has scheduled the ready flag two
frames later but does not wait for the replay, so the replay clears the labels and starts a second
load, and the flag is set during it. Reproduced with a page opened at `?model=example-cottage` and
its IFC touched 300 ms later: ready was set at 1818 ms with no room labels and the status
`loading example-cottage.ifc…`; the labels were back when checked 2.5 s later.

A `render` snapshot taken at that moment would show a half-loaded scene, and the viewer tests
that publish a model just before opening it failed intermittently on a busy machine (worked around
in the tests by #116, which does not fix the viewer).

## What Changes

- The viewer sets `__elmsteadReady` only when no rebuilt-IFC reload is queued or running, so
  ready means the model on screen is the finished one. A reload announced while the first model is
  loading is carried out first, then the two frames are drawn, then the flag is set.
- The queue for reloads announced before the viewer has started moves from `App.tsx` into the
  engine, so the engine can wait for it.
- `?walk=1` and `?measure=1` are applied after that reload, not before it. A reload ends walk
  mode, so a rebuild announced during startup used to end a walk the URL had asked for.
- Not changed: a rebuild after the viewer is ready is a live reload as today (the flag stays set;
  tests wait for `__elmsteadReloads`), the camera and framing kept across a reload, the dev
  server's notification, and `render`'s wait for `__elmsteadReady`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ifc-viewer`: a new requirement, "Ready waits for a startup reload".

## Impact

- `src/frontend/scene/engine.ts` (`start`, `reloadModel`) and `src/frontend/App.tsx` (the
  `started` and `pending` bookkeeping).
- Tests in `tests/viewer-hot-reload.test.ts` that send the rebuild notice while the first load is
  in flight.
- `docs/rendering.md` says when the flag is set, if it does.
- Nothing visible changes except that a page opened during a rebuild takes a moment longer to
  report ready.
