# Proposal

## Why

Elmstead's rear windows look onto the back of another street, whose rear gardens meet Elmstead's rear
boundary wall. Elmstead and its Picton Road neighbours are drawn, but what stands behind them is not. The houses
there are plain two-storey terraces, unlike the Victorian terrace, so the Picton Road builders do not fit them.
The owner wants all five back-street houses eventually (one behind each of Elmstead and Nos 2 to 5); this change
builds the first, directly behind Elmstead, so the shape is settled before the other four repeat it.

## What Changes

- Add a shared builder for the back street's plain terraced houses, `models/elmstead/context/back-street.ts`.
- Add house 1 as a context model of its own, `models/elmstead/context/01-culver-park/`, and refer to it from
  `models/elmstead/index.ts` with `contextModel(...)`, placed where Elmstead's rear garden ends.
- Its plot is Elmstead's plot continued: the garden's taper carries on, so the plot is 7.4 m wide at Elmstead's rear
  wall and about 6 m wide at the street front, 25.5 m long front to back (owner).
- House 1 is the end of its terrace: a main house 8 m deep and about 6 m wide at the street, its end wall right along the tapered boundary, under a gabled roof, its gable end showing at the
  end of the terrace, and a rear extension about 3.5 m wide and 6.5 m deep, two storeys, its gable facing the rear (owner).
- The ground outside the house, to the rear, is all patio (owner): a paving slab over the plot, with no lawn.
- A dry stone boundary wall along the end side, from Elmstead's rear wall to the extension's rear corner, with a gate gap near the
  house, modelled as two walls (a long wall and a short pier against the extension) rather than an opening, as the owner's photo
  shows the gap open above (owner).
- Everything not given by the owner is a guess, marked as one in the code (see design.md).
- The pavement carries on: its side strip continues past Elmstead's rear wall along the plot's tapered boundary, 800 mm wide as before, to
  the back street's front, then wraps round the corner and runs along the front of the back street's houses, 1300 mm wide as along Picton
  Road (both guesses; the owner has said only that it continues and wraps around).
- Not in this change: houses 2 to 5 and the pavement along their fronts (it will extend as they are added), the back street's road,
  interiors, and constraints (the owner has given no measurements to pin).

## Capabilities

### New Capabilities

None. This adds a model, not pipeline behaviour.

### Modified Capabilities

None. The existing `context-models` requirements already cover a referenced model's placement, ids and build order,
and the change sets `skip_specs: true`.

## Impact

- `models/elmstead/context/pavement/index.ts`, `tests/pavement.test.ts`, `models/elmstead/context/back-street.ts` and `models/elmstead/context/01-culver-park/` (new), `models/elmstead/index.ts`,
  `docs/modelling.md`, and a test in `tests/`.
- No schema or `src/` change; no new element type, since walls, slabs and gabled roofs already express the houses.
