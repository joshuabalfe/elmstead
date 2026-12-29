# Proposal

## Why

ELM-95 built the first house on the street behind Elmstead (1 Culver Park) and left four more to do, one behind each of
Nos 2 to 5 of Picton Road. The owner wants them in now as the plain house repeated, so the street reads as a terrace, with
each house's details (windows, door, roof, extension) refined in later changes.

## What Changes

- Add houses 2 to 5 of Culver Park as context models of their own, `models/elmstead/context/02-culver-park/` to
  `05-culver-park/`, each built by `backStreetHouse` and referred to from `models/elmstead/index.ts`.
- Each is house 1 copied without its extension (the owner says they will not necessarily have one): an 8 m deep main house, patio
  over the rest of the plot, the same guessed door, windows, pitch and walls. Only the plot differs: each is a straight
  plot one Picton Road frontage (`houseDepth`) wide, so it backs onto exactly one of Nos 2 to 5 and the party lines stay in line
  with the terrace in front. Their end walls are party walls, so they have no end windows and no stone boundary wall.
- A separating fence on every party line, as the Picton Road houses have: a thin wall 3 m high (the owner says the fences on this street are usually about 3 m; the Picton Road ones are 1.8 m) on the house's high-y line, from the rear
  edge of the plot to the house's own rear wall (a `fenceEndX` option stops it short of a neighbour's extension, as house 1's does). House 1 gets one too, against house 2.
- The pavement runs on along the front of houses 2 to 5, to the end of the street's frontage level with No 5.
- House 2 is then estimated from the owner's photo of the backs of the houses: a two-storey rear extension on its low-y side, two thirds of the
  plot's width (the owner's reading) and house 1's depth (a guess), with glazed double doors on its ground floor and a window above, its gable to the rear,
  and a single-storey extension filling the rest of the plot's width beside it, as deep, under a low lean-to roof. Nothing else is read off the photo.
- House 3 is estimated from the same photo: a two-storey extension across the plot's whole width, its gable to the rear with three first-floor windows,
  and a single-storey extension behind it, as wide, under a lean-to roof, with bifold doors across its rear wall, the full width less 2 m (owner). The depths (3.5 m and 3 m) are guesses.
- House 4 is like house 2, split half and half between the two-storey and single-storey extensions, with a flat roof on both (the two-storey one has no gable).
- House 5 is like house 2, but its two-storey extension is three quarters of the plot's width and its walls and ridge are higher (eaves 5.6 m, 600 mm over
  the main house's; a guess at the owner's "higher"). The main house is the plain copy.
- Houses 2, 4 and 5's single-storey extensions each have patio doors in their rear wall (owner): two leaves, 350 mm in from each corner, up to 2.4 m wide.
- Houses 3 to 5 each have a large shed in the back garden (owner): a lean-to against the plot's back wall, the plot's full width and about 4 m deep (house 5's is 5 m), under a
  mono-pitch roof rising to the full height of that wall (the garden wall of the Picton Road house in front, 4.5 m above its garden). Its sides are the 3 m
  fences, so it has a front wall and a roof; the 2.2 m eaves are a guess and the pitch follows (about 22 degrees, and about 18 for house 5's deeper one).
- Also, on Picton Road, No 5 - Bay House's garden wall with No 6 is as high and thick as its rear boundary wall (owner), not a thin 1.8 m fence: a
  `sideWallLikeRear` garden option, set only for Bay House (`models/elmstead/context/terrace/garden.ts`, `05-BayHouse`).
- Not in this change: any house's own details, the road, interiors, constraints (no measurements).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This adds models, as ELM-95 did, so the change sets `skip_specs: true`.

## Impact

- `models/elmstead/context/back-street.ts`, `models/elmstead/context/02-culver-park/` to `05-culver-park/` (new),
  `models/elmstead/context/pavement/index.ts`, `models/elmstead/index.ts`, `models/elmstead/context/terrace/garden.ts`, `models/elmstead/context/05-BayHouse/index.ts`, `tests/terrace-houses.test.ts`, `docs/modelling.md`,
  `tests/back-street.test.ts`, `tests/pavement.test.ts`.
- No schema or `src/` change: walls, slabs and gabled roofs already express them.
