# Proposal

## Why

The owner wants a variant of Elmstead's "Garage - Simple" garage (elm-90) with a pitched roof
instead of the flat one (27 Dec 2026). The roof is asymmetric:

- a small parapet in the street wall, over the roller door;
- a steep slope rising from behind the parapet to a ridge about 25% of the way across;
- a shallow slope falling the remaining 75% to the party wall.

## What Changes

- Move `models/elmstead/revisions/garage-simple.ts` and its constraints into a folder revision,
  `garage-simple/index.ts` and `garage-simple/constraints.ts`, so it can have a child. Its output
  is byte-identical.
- Add the nested revision `garage-simple/revisions/pitched-roof.ts`, with output
  `elmstead@garage-simple@pitched-roof`.
  - It replaces `roof-garage` with two planes: `roof-garage-steep` at 30° and
    `roof-garage-shallow` at 15°.
  - The steep slope's gutter runs along the street wall's inner face. The ridge is a quarter of the
    way from the street wall's outer face to the party line.
  - The street wall thickens from 350 to 450 mm, with its outer face still on the boundary, so it
    can carry the parapet. The garage's room and floor start at its new inner face.
  - The street wall rises to a parapet 450 mm above the roof's top surface at the gutter.
  - The front and rear walls become gables under the roof.
  - The roller door is recessed to the street wall's inner face with `leafAt: { face: "left" }`,
    which elm-94 (#297) adds. This change stacks on it.
  - The roof's lowest point, its underside at the party wall, is 2.2 m above the garage floor
    (2800 above the garden). The party wall comes down to meet it, so the roof no longer meets
    the top of No 2's rear boundary wall.
- Add `tests/elmstead-garage-pitched.test.ts`.
- Pipeline code, the schema and constraints are unchanged here; the door position needs elm-94. The revision inherits its parent's
  constraints.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This is a model revision only.

## Impact

- New: `models/elmstead/revisions/garage-simple/revisions/pitched-roof.ts` and
  `tests/elmstead-garage-pitched.test.ts`.
- Moved: `models/elmstead/revisions/garage-simple{.ts,.constraints.ts}` → `garage-simple/`. Its
  only importer, `tests/elmstead-garage.test.ts`, is updated.
