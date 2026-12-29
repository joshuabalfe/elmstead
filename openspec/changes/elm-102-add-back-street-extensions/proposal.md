# Proposal

## Why

ELM-97 added houses 2 to 5 of Culver Park as plain copies of house 1 and was merged with only that scaffolding. The owner has since
read what the backs of the houses look like off a photo, so each house now needs its own extensions and garden, and the street's
fences and one Picton Road wall need correcting. Everything here is read off one photo or the owner's remarks, so it is indicative.

## What Changes

- **House 2**: a two-storey rear extension two thirds of the plot's width on the low-y side under a rear gable, glazed double doors under a window,
  and a single-storey extension filling the rest of the width, as deep, under a low lean-to roof, with patio doors in its rear wall.
- **House 3**: a two-storey extension across the plot's whole width with a three-window rear gable, and a single-storey extension behind it, as wide, under a
  lean-to roof, with bifold doors across its rear wall, the full width less 2 m (owner). Depths (3.5 m and 3 m) are guesses.
- **House 4**: like house 2 but split half and half, both extensions flat-roofed (150 mm slabs), the single-storey one with patio doors.
- **House 5**: like house 2 but the two-storey extension is three quarters of the plot's width, with a window (not double doors) on its ground floor and
  higher walls and ridge (eaves 5.6 m, 600 mm over the main house's); the single-storey one has patio doors.
- **Sheds**: houses 3 to 5 each have a large shed leaning against the back wall, the plot's full width, 4 m deep (house 5's is 5 m), under a mono-pitch roof rising to the full
  height of that wall (4.5 m above the Picton Road garden). The 3 m fences are its sides.
- **Fences**: the Culver Park party fences are 3 m high (the owner says they usually are on this street), and each stops where the next extensions' rear walls begin
  (`fenceEndX`).
- **Bay House**: on Picton Road, No 5's garden wall with No 6 is as high and thick as its rear boundary wall (owner): a `sideWallLikeRear` garden option, set only for Bay House.
- Everything the owner has not given (depths, eaves, pitches, door widths) is a guess, marked in the code.
- Not in this change: the houses' main rear walls, interiors, constraints (no measurements).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This changes models, as ELM-95 and ELM-97 did, so the change sets `skip_specs: true`.

## Impact

- `models/elmstead/context/back-street.ts`, `models/elmstead/context/0[1-5]-culver-park/index.ts`, `models/elmstead/context/terrace/garden.ts`,
  `models/elmstead/context/05-BayHouse/index.ts`, `models/elmstead/index.ts`, `docs/modelling.md`, `tests/back-street.test.ts`, `tests/terrace-houses.test.ts`.
- No schema or `src/` change: walls, slabs, gabled and lean-to roofs already express them.
