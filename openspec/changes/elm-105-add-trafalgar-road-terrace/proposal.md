## Why

Elmstead's end wall faces Trafalgar Road, which runs at right angles to Picton Road, and across it stands a terrace of plain two-storey houses. It is missing from the context, so the end of the house looks out over empty ground. The street continues past what is rendered, so the terrace should dissolve at each end rather than stop.

## What Changes

- Three new grey context models, built by `context/trafalgar-terrace.ts`: `trafalgar-road` (the middle run, solid, 3 houses past each end of what is rendered here), and `trafalgar-road-west` and `-east`, each 20 m long and faded out away from it with the context `fade` of elm-103 (several fade lines in one view, following elm-104) (one reference fades along one line, so each end is a model of its own). The terrace is plain two-storey houses with no doors or windows, under a gabled roof whose ridge runs along the road, with a dividing wall up to the gable on every house boundary, a thin 10 mm gap over each in the roof and the front and rear walls (no raised ridge or new element: the owner prefers just a thin gap) and an end wall at each end of the terrace (owner), so nobody can see inside like a tunnel.
- The front wall stands 7.5 m from Elmstead's end wall (owner) and follows the garden's taper (owner), the block staying 8 m deep. An 800 mm pavement runs along its front (owner).
- A flat-roofed extension stands at the rear of most houses (owner), varying so it is not repetitive: the owner's full-width two-storey, full-width single-storey and three-quarter-width two-storey, with half-width two-storey, three-quarter single-storey and none as guesses, chosen by a fixed hash of the house's place. Everything else is a guess marked in the model: 5 m houses, 3 m extension depth, 2.6 m single-storey eaves, narrower extensions against the east party wall, the Culver Park walls, eaves and pitch.
- The Culver Park houses' main roofs stand a 5 mm verge in from each party wall, roof and facade, as the Picton Road houses' now do too (10 mm between neighbours on every terrace), so the same thin line shows over every party wall of all three terraces. The end house of the terrace (1 Culver Park) keeps its roof to its end wall.
- Each Trafalgar Road house has a 20 m deep garden (owner) behind its rear wall, a grass slab following the taper, with a thin 1.8 m fence along each party line (a guess: Elmstead's own garden fence is the precedent). The ends of the terrace have no fence.
- The Blueprint and Drawing passes compare a surface's class without its fade offset when ruling class-change edges, so no line is drawn across a facade where a fading model meets the one it fades away from (the joins between the Trafalgar Road runs, and No 5 and the placeholder No 6).
- The ink of a fading model thins out with the square of how much of the model is left, so its heavy edge is gone before the model is (`inkFade` in `scene/effects/fade.ts`).
- The Drawing styles draw the ground line round the context models' holes at 0.4 of the building's width and the pen's lines on a context model at half weight, so the heavy edge along the pavements and the houses is a frame and not the subject (the owner: it did not look right with the fade-outs). The line is ruled round the merged outline of the solid and the fading models, and fades along each fading model's fade line, so no edge is ruled where a solid model meets a fading one and the line blends into each fade-out.
- The No 6 placeholder (`06-next-house`) gets a plain lawn behind it as far as the other gardens go, so No 5's garden carries on into the fade-out and the ground line merges and fades with it, and no hard end cap is ruled where No 5's garden ends.
- Elmstead refers to all three, placed at its own origin. `back-street.ts` exports `box` and its sizes so the terrace is built the same way.

## Impact

Model only: new context models and their test. No schema, pipeline or constraint changes, and no specs (`skip_specs`).
