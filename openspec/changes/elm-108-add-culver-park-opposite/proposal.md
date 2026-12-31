## Why

Across Culver Park from its houses stands another terrace, and the context has nothing there, so the street looks out over empty ground. This adds it as plain houses like Trafalgar Road's, and carries it on, fading out, since the street continues.

## What Changes

- Two new grey context models, built by `context/culver-opposite.ts`: `culver-opposite` (as long as Culver Park's solid houses, Nos 1 to 5, from level with No 1's end wall at Trafalgar Road) and `culver-opposite-far` (four more houses, faded out with the context `fade` along the street). Elmstead places each at its own origin turned a quarter turn, in the existing `Culver Park` viewer group (owner).
- Each house is very plain (owner): a two-storey house under a gabled roof whose ridge runs along the street, with no doors, windows or bays, a dividing wall on every boundary and an end wall at each end of the terrace, and the 10 mm gap between neighbours' roofs and front and rear walls the other terraces have. Houses are 6 m wide (owner) and 8 m deep (a guess, as Trafalgar Road's).
- The first house is cut by the garden's boundary carried on (owner), as Trafalgar Road's terrace follows it, so the road between them keeps its width: it is 6 m wide along its front and narrower behind.
- A gabled extension at the rear of each house (owner), as across Picton Road: two thirds of the house's width (4 m), 6 m deep, against its west party wall with its gable at the back, its eaves low enough that its ridge stays under the main roof's eaves.
- A 2.2 m wall (owner) along the back of every garden, on the angled rear boundary, and along the side of the end garden, on the end line carried on, with a 3.5 m gate gap (owner) near the rear, as No 1 Culver Park's has: the long wall, the gap, then a short pier at the rear corner.
- A lawn behind each, 17 m deep behind the first house, 10 m behind the fifth and 8 m behind the eighth (owner) with a thin fence on each party line, and a pavement along the front.
- The road is 5 m kerb to kerb (owner) with a pavement 800 mm wide (owner) on each side: Culver Park's own pavement, along the front of its houses, is narrowed from 1.3 m to 800 mm (the Picton Road pavement stays 1.3 m). The far one is wrapped round the first end wall, 800 mm wide as Elmstead's is, and on along the first garden.
- No 1 Culver Park's own gate gap, in its stone side wall, is widened from 3 m to the same 3.5 m (owner): the one constant `gateWidth` in `context/back-street.ts`, shared with the new terrace. Its pier stays 700 mm, so the long wall is 500 mm shorter.
- Everything not marked owner is a guess in the model.

## Impact

Model only: new context models and their test. No schema, pipeline or constraint changes, and no specs (`skip_specs`). Built on `elm-107-add-picton-road-opposite`, whose `Picton Road (Opposite)` group is unchanged.
