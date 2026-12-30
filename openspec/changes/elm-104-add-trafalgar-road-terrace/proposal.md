## Why

Elmstead's end wall faces Trafalgar Road, which runs at right angles to Picton Road, and across it stands a terrace of plain two-storey houses. It is missing from the context, so the end of the house looks out over empty ground. The street continues past what is rendered, so the terrace should dissolve at each end rather than stop.

## What Changes

- Three new grey context models, built by `context/trafalgar-terrace.ts`: `trafalgar-road` (the middle run, solid, 3 houses past each end of what is rendered here), and `trafalgar-road-west` and `-east`, each 20 m long and faded out away from it with the context `fade` of elm-103 (one reference fades along one line, so each end is a model of its own). The terrace is plain two-storey houses with no doors or windows, under a gabled roof whose ridge runs along the road, with a dividing wall up to the gable on every house boundary and an end wall at each end of the terrace (owner), so nobody can see inside like a tunnel.
- The front wall stands 7.5 m from Elmstead's end wall (owner) and follows the garden's taper (owner), the block staying 8 m deep. An 800 mm pavement runs along its front (owner).
- A flat-roofed extension stands at the rear of most houses (owner), varying so it is not repetitive: the owner's full-width two-storey, full-width single-storey and three-quarter-width two-storey, with half-width two-storey, three-quarter single-storey and none as guesses, chosen by a fixed hash of the house's place. Everything else is a guess marked in the model: 5 m houses, 3 m extension depth, 2.6 m single-storey eaves, narrower extensions against the east party wall, the Culver Park walls, eaves and pitch.
- The Blueprint and Drawing styles ruled the ink of every fading model along one shared line, so a fade along a different line (the Trafalgar ends, along x) made the Picton Road and Culver Park fades (along y) keep their outlines. The composite now fades each model's ink along its own line: classes a further offset up for each distinct line, up to four (`scene/effects/fade.ts`).
- Elmstead refers to all three, placed at its own origin. `back-street.ts` exports `box` and its sizes so the terrace is built the same way.

## Impact

New context models and their test, and the composite pass of the Blueprint and Drawing styles (viewer only; the model, schema and constraints are otherwise unchanged). No specs (`skip_specs`).
