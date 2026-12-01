# Design

## Context

`start()` in `src/frontend/scene/engine.ts` shows the first model, then schedules
`__elmsteadReady` two animation frames later and returns without waiting for them. `App.tsx` holds
a rebuilt-IFC notice that arrives before `start()` returns in `pending`, and calls
`api.reloadModel` for it right after `start()` returns. That call runs concurrently with the two
frames: it fetches `models.json`, then `show()` clears the labels and begins a second load. On a
quiet machine the frames win; on a busy one the reload does, and the flag is set mid-load.

## Goals / Non-Goals

**Goals:**

- `__elmsteadReady` means the model is drawn, whatever the timing of a rebuild notice.

**Non-Goals:**

- No change to a reload after ready. It still swaps the model in without clearing the flag, and
  tests wait for `__elmsteadReloads`. Making ready go false and true again would change what every
  viewer test waits for.
- No change to the dev server, the notice, or what a reload does.
- No change to what a reload does to walk mode: it still ends walk first, so `?walk=1` opened
  while a rebuild notice lands in startup is not in walk mode afterwards. Found when the tests
  were run without #116's wait; the tests keep that wait, which stops the stray notice reaching
  the page at all.
- No fix for the three viewer test files with their own `publish` (they keep the race in their
  setup); this removes the cause they work around.

## Decisions

- **The engine owns the queue.** `reloadModel` called before `start()` has shown the first model
  records the name instead of acting, and `start()` replays the names itself. Alternative: keep
  the queue in `App.tsx` and have it tell the engine to set the flag after the replay. Rejected:
  the flag would then be set in two places, and the engine would depend on React's effect to say
  when startup is over.
- **`start()` waits for `viewChain`, then the two frames, then sets the flag.** `viewChain` is
  the promise every reload already runs on, so waiting for it covers a replay and anything
  queued behind it. It loops until the chain stops changing, so a second notice that arrives during
  the replay is covered.
- **A notice during the first load replays as a full reload** of the model that just loaded. That
  costs a second load on an already slow path, and is rare outside development; skipping it when
  the first load began after the rebuild would need file times the page does not have.

## Risks / Trade-offs

- [A page opened during a rebuild takes longer to be ready] → only when a notice lands in the
  startup window; it is the cost of ready meaning ready.
- [A reload that never settles would hold ready back] → the chain's catch already reports a
  failed reload and carries on, so the wait ends; a new test checks a failed reload still lets the
  flag be set.
