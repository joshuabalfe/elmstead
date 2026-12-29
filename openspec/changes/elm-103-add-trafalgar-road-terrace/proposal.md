## Why

Elmstead's end wall faces Trafalgar Road, which runs at right angles to Picton Road, and across it stands a terrace of plain two-storey houses. It is missing from the context, so the end of the house looks out over empty ground.

## What Changes

- A new grey context model, `trafalgar-road`: one uniform block of two-storey terrace houses with no doors or windows, under a gabled roof whose ridge runs along the road. Its front wall stands 7.5 m from Elmstead's end wall (owner).
- Everything else is a guess, marked as one in the model: the block is 8 m deep, with the Culver Park houses' walls, eaves and pitch, and runs from Elmstead's front line to the street behind's front line, then 20 m further past each end, as the street continues; with an 800 mm pavement along its front (owner) and a flat-roofed extension at the rear of most whole houses (owner), varying so it is not repetitive: the owner's full-width two-storey, full-width single-storey and three-quarter-width two-storey, with half-width, three-quarter single-storey and none as guesses, chosen by a fixed hash of the house's place (5 m houses, 3 m deep, single storey 2.6 m to the eaves, three-quarter ones against the east party wall: guesses), following the garden's taper (owner).
- Elmstead refers to it, placed at its own origin. `back-street.ts` exports `box` and its sizes so the block is built the same way.

## Impact

Model only: a new context model and its test. No schema, pipeline or constraint changes, and no specs (`skip_specs`).
