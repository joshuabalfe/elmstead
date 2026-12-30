# Proposal

## Why

The viewer has one **Context** switch for every context model. Elmstead now has eleven: the terrace
(Nos 2 to 5), the pavement, and Culver Park (Nos 1 to 5) behind it, and a Trafalgar Road terrace is on
its way (ELM-104, PR #320). Looking at one street means hiding all of them. A model should be able to say which
context models belong together, and the viewer should let each group be shown or hidden on its own.

## What Changes

- **Schema:** a context entry takes an optional `group`, a name such as `Picton Road`. Entries with the
  same group are shown and hidden together. `contextModel(...)` takes it too.
- **Viewer:** the **Context** switch stays as the master for all context. Under it, a model with more
  than one group lists a checkbox for each. `?context=0` still starts everything off; a new
  `?contextOff=picton-road,culver-park` starts the named groups off. A model with one group (or none)
  shows the switch alone, as now.
- **Ground:** the piece that fills the ground's holes when context is off is written once per group, so
  hiding one group fills only its holes. A model with no groups writes the same single piece as now.
- **Elmstead:** the pavement is split by street into `pavement-picton-road` and `pavement-culver-park`,
  and the context is grouped as **Picton Road** (Nos 2 to 5 and the pavement along the terrace front,
  round Elmstead's corner and along its end wall to the Culver Park street line) and **Culver Park**
  (Nos 1 to 5 and the pavement along their front). A pavement that wraps a building's corner belongs to
  the street that building's front faces (owner).
- Not in this change: groups on the plans or the snapshots (they draw all context, as now), and groups
  within groups.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `context-models`: the `group` field, groups' names, and the ground piece for each group.
- `ifc-viewer`: the group checkboxes, `?contextOff=`, and hover and shadows following the groups drawn.
- `model-authoring`: `contextModel` takes `group`.

## Impact

- `src/shared/schema/schema.ts` (and the regenerated `schema/building.schema.json`),
  `src/backend/model/helpers.ts`, `src/shared/geometry/ground.ts`, `placement.ts`, `src/backend/ifc/writer.ts`.
- `src/frontend/`: `state/store.ts`, `components/Toolbar.tsx`, `scene/engine.ts`, `context-models.ts`,
  `storey-motion.ts`, `lib/context-ground.ts`.
- `models/elmstead/`: `index.ts` and `context/pavement/`, which becomes two models. The output
  `out/pavement.*` goes (git-ignored); `tests/pavement.test.ts` and the docs follow.
- ELM-104 (PR #320) also edits `models/elmstead/index.ts`. Whichever merges second groups the Trafalgar
  Road terrace; until then it would show under **Other**.
