# Design

## Context

Context models are full buildings in their own folder, placed by `contextModel(id, name, model, { at, rotation })` and
built first. The pavement is the nearest precedent for a context that is not a Picton Road house: it is placed at
Elmstead's origin and drawn from Elmstead's own measurements. Elmstead's garden already defines the taper
(`gardenOuterX`, `gardenTaper`, `plotBoundaryY` in `models/elmstead/garden.ts` and `shared.ts`). See proposal.md for why.

## Goals / Non-Goals

**Goals:**

- House 1 correct in position, size and roof, derived from the taper and the owner's figures.
- A builder that houses 2 to 5 can call with their own plot, and nothing in it that is specific to house 1.

**Non-Goals:**

- The Picton Road builders are not reused or generalised; the two styles share little.
- No interiors, no detailed openings: a plain door and a few plain windows only.

## Decisions

- **One model per house, with a shared builder.** Each house is a folder under `context/` built by
  `back-street.ts`, which takes the plot's party and end lines and the house's own dimensions. Alternatives: one model for
  all five (a change to one touches all, and it breaks the one-model-per-building pattern), or one parameterised house
  (assumes identical houses, which a tapering row is not).
- **Elmstead's axes, rotation 0, as the pavement does.** The model's origin is Elmstead's, so the plot's lines are
  expressed in Elmstead's coordinates and the taper comes from the garden's own constants rather than copies.
- **Plot.** From `gardenOuterX` (28.2 m) for 25.5 m. The high-y edge is the straight party line (y = `coreD`); the low-y
  edge is the garden's taper line continued, so the width falls from 7.4 m to about 6.04 m, which matches the owner's 6 m.
  The 25.5 m is a named constant, as it is the owner's.
- **House 1 is the end of its terrace.** Its end wall is on the low-y (tapered) side, facing the side street; its party wall
  is on the high-y side. The main roof's ridge runs along the street, so the gable shows at the end.
- **Ground is paving (owner).** The plot's outline, from `gardenOuterX` to the street line and bounded by the party line and the
  taper line, is one paving slab, so the context has a surface between Elmstead's rear wall and the house and beside the extension.
  The pavement model is extended below.
- **The house is at the front of the plot and the extension is on the end side (owner).** The front wall's outer face is on the street
  line, and the extension is on the end side beside the main house's end wall.
- **The end-side boundary wall is two walls (owner's photo).** A stone wall along the true boundary line from Elmstead's rear wall to the
  extension's rear corner, its outer face on the boundary like Elmstead's own boundary wall, with the gate gap left between a long wall
  and a short pier against the extension. Two walls, not one wall with a doorway: the gap is open above (a doorway would leave wall over
  it unless it ran the full height, as Elmstead's gate does), and each end of the gap is then a real wall end. The gate leaf is not modelled.
  The gap's width and the pier's length are guesses read off the photo, and the wall's height too.
- **The pavement wraps round (owner).** Its outline's rear edge at Elmstead's rear wall goes: the side strip carries on beside the
  boundary, its outer edge the boundary's line moved out 800 mm at right angles (as before), to the street line plus 1300 mm, then turns
  along the back street's front (x from the street line to that), up to the party line where house 1's frontage ends. The pavement imports
  the plot's length from `back-street.ts`, so the two cannot disagree. The strip along the fronts of houses 2 to 5 extends when they are added.
- **The house tapers with the plot (owner).** Its end wall, and the extension's, run right along the tapered boundary, so the main house
  is the plot's width where it stands (about 6 m at the front, wider behind) and its party wall stays straight. The extension keeps its
  3.5 m width (owner, at its rear) measured from the boundary, so its eaves and ridge run parallel to it.
- **Guesses, each a named constant with a comment saying so:** a 35 degree pitch, eaves about 5 m above ground, 220 mm walls, and
  a plain door and windows.

## Risks / Trade-offs

- **The pitch, eaves and openings are guesses** that change what the viewer shows → they are constants in one place, named, so
  correcting them is a one-line change, and the PR says which they are.
- **The end wall is not square to the front and rear walls** → the walls along it are slightly off square (about 3 degrees), and
  the gable and roof planes are measured along the boundary, a difference of a few millimetres that is not worth modelling.
- **A sloped gable wall's length must be a whole number of mm** (the check measures its profile against the exact length, and `along`
  is whole mm) → the end walls use whole-mm run and rise pairs, 7995 and 400 for the main house and 6475 and 360 for the extension,
  so the depths are 7.995 m and 6.475 m, not 8 m and 6.5 m, and the walls stand on the plot's side of the boundary, within 30 mm of it.
