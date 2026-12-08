---
name: propose-a-model-revision
description: Write, check, build and review a revision, meaning a proposed alternative to an existing building (an extension, a knock-through, a wider window, a demolition) kept in the model's `revisions/` folder, leaving the base model untouched. Use when asked to "propose", "draft an alternative", "what if we...", "show the change to...", or to see what a change does to the existing building. Not for correcting the building as it is: that changes the base model itself, with edit-an-existing-building-model.
---

# Propose a model revision

Two different things get called "an edit to the model". Keep them apart:

|                    | What it is                   | Where                          | Skill                                                                          |
| ------------------ | ---------------------------- | ------------------------------ | ------------------------------------------------------------------------------ |
| **The base model** | the building as it is        | `models/<model>/` (`index.ts`) | [edit-an-existing-building-model](../edit-an-existing-building-model/SKILL.md) |
| **A revision**     | a proposed alternative to it | `models/<model>/revisions/`    | this skill                                                                     |

- Correcting the base is changing the building's description: "the window is actually 1.1 m". Do it
  in the base itself, and every revision picks it up.
- A revision never changes the base. It is a list of edits that `revise(base, [...])` applies to a
  **copy** of the base: "widen the window to 1.8 m". Its output is a separate model named
  `<model>@<revision>`.

If you cannot tell which the user means, ask: "is the window really 1.1 m, or do you want to see it
widened?"

## Where it goes and what it is called

```
models/<model>/
  index.ts                  the building as it is (the base)
  constraints.ts
  revisions/
    knock-through.ts        a file revision: <model>@knock-through
    rear-extension/         a folder revision: <model>@rear-extension
      index.ts              default-exports the revised model
      constraints.ts        (optional) the revision's constraints
```

A real, small one to copy is `models/examples/example-cottage/revisions/rear-extension.ts` with its
`rear-extension.constraints.ts`. Names are kebab-case. A revision has **exactly its base's storeys**:
it cannot add, remove or change a storey (a half-landing or external storey belongs in the base).

### Nest it, or make a sibling?

Nest a revision under another when it only makes sense **on top of** that one, so its diff should
show just its own step. "Now furnish the study the bathroom move frees up" is a nested revision of
the bathroom move. Make a **sibling** in `models/<model>/revisions/` when it is an alternative to the
others, to compare with Existing: "or put the bathroom in the box room instead".

A nested revision lives in its parent's `revisions/` folder, so the parent must be a folder
revision. Move a file revision to `<name>/index.ts` first, adding a `../` to each relative import,
and check that its outputs and diff haven't changed. Then the nested revision imports its parent
(`../index.js` from a file, `../../index.js` from a folder's `index.ts`) and revises it. Its output
name is `<model>@<parent>@<name>`, and its base is the parent: its storeys, diff and inherited
constraints all come from there. It reads what it changes from the parent, with the lookups
(`wallOf(parent, id)`) and `update`, never by rebuilding an element from the base model's modules:
a `replace` built from those puts the base's version back and silently undoes the parent's change.
A real one to copy is
`models/examples/example-cottage/revisions/furnished/revisions/home-office.ts`. See [docs/modelling.md](../../../docs/modelling.md#nested-revisions-a-revision-of-a-revision).

## Write it

```ts
import base from "../index.js";
import {
  addTo,
  doorway,
  mm,
  remove,
  revise,
  update,
  wallOf,
  type Window,
} from "../../../../src/backend/model/index.js";

const north = wallOf(base, "wall-north"); // to place the new doorway in

export default revise(base, [
  remove("window-kitchen", "wall-living-kitchen"),
  update("window-living", (w: Window) => ({ ...w, width: mm(1800) })),
  addTo("storey-ground", {
    walls: [/* ... */],
    openings: [doorway("doorway-lean-to", north, mm(1500), { width: mm(900), height: mm(2100) })],
  }),
]);
```

- Edits are `remove(...ids)`, `replace(...elements)`, `update(id, (current) => next)`,
  `addTo(storey, { walls, openings, slabs, rooms, stairs, railings })` and
  `addComponents({ doors, windows })`. Use `update` to change part of an element: its function gets
  the element as it is in the model being revised, and annotating its parameter (`(r: Room) => …`)
  types it.
- Always go through `revise`: pushing to `ground.walls` in a revision changes the _base itself_ for
  every model in the process.
- An edit that names an id the base does not have, adds one it already has, or puts a value in the
  wrong collection is an ERROR against that id. So a revision breaks loudly if its base changes.
- **Removing does not cascade.** Remove a wall and its openings stay, and `check` reports them. List
  each demolished opening in the revision.
- **Openings move with their wall.** Replacing a wall whose start moved shifts every opening on it.
  Lengthen at the end, or re-place the openings in the same revision.
- Read elements from the base with the lookups, `storeyOf`, `wallOf`, `roomOf`, `slabOf`,
  `openingOf`, `doorOf`, `windowOf` and `furnishingOf`, which fail with an ERROR naming a missing id
  (no `find(...)!` or `as Door`), and derive from faces (`face`, `centredOn`), as for any model.
  Give new doors' swings in compass words, `{ opensInto, hingeAt }`.
- If the revision needs to _reshape_ the building (move a rear wall that rooms, slabs and openings
  all derive from), editing values is poor: make the base export a function of that dimension and
  call it from the revision ([Modelling](../../../docs/modelling.md#when-to-make-the-base-parametric-instead)).
  That changes the base, so agree it first.

## Its constraints

A revision is checked against its base's constraints, unchanged. When it moves something that was
measured, say so in its own constraints file with `reviseConstraints(base, [...])`:
`removeConstraint(id, why)`, `replaceConstraint({...})`, `addGroups(...)`. A removed or replaced
constraint needs a real source in its `note` (drawings, a survey), like any other
([record-model-constraints](../record-model-constraints/SKILL.md)). **Ask the user before removing
or replacing a base constraint**, and never do it only to get past the error. The error names the
file to revise it in.

## Build it and read the diff

Build the **base first**: the revision's Diff pictures need the base's IFC to draw removed
elements, and are drawn with a warning without it.

```sh
npm run all models/<model>
npm run all models/<model>/revisions/<revision>.ts    # or the folder path
```

- `diff  <model>@<revision>: N added, N changed, N removed` is printed by `check`, `build` and `all`.
  It never fails the run: adding and removing things is the point. `out/<model>@<revision>.diff.json`
  lists each element.
- A renamed element is both removed (old id) and added (new id). An opening is also changed when
  its host wall or component changes. A stair is compared whole. A lengthened wall is changed whole.
- Outputs are named `<model>@<revision>`. Look at them with
  [inspect-the-rendered-output](../inspect-the-rendered-output/SKILL.md): the plan, the 3D views and
  `.3d-diff-*.png`, then `?model=<model>%40<revision>&diff=1` in the viewer for the changes panel.
  Check the revision changes what you meant and nothing else.

## If it needs something the schema cannot say

Same rule as a model edit: stop, and use
[add-support-for-new-element-types](../add-support-for-new-element-types/SKILL.md).
