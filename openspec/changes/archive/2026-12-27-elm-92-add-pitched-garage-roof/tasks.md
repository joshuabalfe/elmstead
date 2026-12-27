# Tasks

## 1. Make Garage - Simple a folder revision

- [x] 1.1 Move `garage-simple.ts` and `garage-simple.constraints.ts` to `garage-simple/index.ts`
      and `garage-simple/constraints.ts`, fix the relative imports and the test import.
- [x] 1.2 Rebuild it and check that `out/elmstead@garage-simple.building.json` is byte-identical.

## 2. The pitched-roof revision

- [x] 2.1 Write `garage-simple/revisions/pitched-roof.ts`: the two planes, the parapet, the gables
      and the party wall's new height.
- [x] 2.2 Write `tests/elmstead-garage-pitched.test.ts` covering:
  - the checks;
  - the pitches and the ridge at 25%;
  - the low edge 2.2 m above the garage floor;
  - the 450 mm parapet over the door;
  - the gables under the roof;
  - nothing else changed.
- [x] 2.3 `npm run all` the revision. Look at the 3D views from the street and from the lawn.
- [x] 2.4 Steep pitch from 45° to 30° (owner).
- [x] 2.5 Street wall from 350 to 450 mm (owner), moving the room and floor's street edge to its
      inner face.
- [x] 2.7 Roller door at the street wall's inner face (owner), with elm-94's `leafAt`, stacking
      this branch on `elm-94-add-door-leaf-position`.
- [x] 2.6 Low edge to 2.2 m clear above the garage floor (owner), no longer level with No 2.

## 3. Ship

- [x] 3.1 `npm run test:changed`, `npm run typecheck`, `npm run format`.
- [x] 3.2 Draft PR `ELM-92: Add a pitched roof variant of the garage`, with screenshots on
      `pr-evidence`.
- [x] 3.3 After merge: `openspec-archive-change`. There are no delta specs to sync.
