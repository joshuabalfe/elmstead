# Design

## Context

A view change goes through `applyViewChange(change, animate, restageStoreys)` in
`src/frontend/scene/engine.ts`. Inside a frame hold it runs `change()`, then, whatever changed:

1. `storeyMotion.apply` when the switch decides which items are drawn (Furniture, Ground);
2. `diffMode.refresh`, which reruns `diffModels` and `changedParts` (polygon-clipping) on the base and
   revision JSON, both unchanged since the load;
3. `loadLabels`, which calls `labels.clear()` (a `disposeTree` of every label, plan and constraint
   group), refetches `/out/<name>.constraints.json` with no cache, and `labels.build` rebuilds every
   storey's dimensions, room and furnishing labels, floor fills, wall tops, Diff layers and constraints;
4. `style.apply`, `dresser.dress` (undress, then every highlight, outline, ghost and fade again) and
   `sunRig.apply`.

Each overlay run in `overlay.ts` makes its own `MeshBasicMaterial`, `MeshLambertMaterial` (floor) or
`LineMaterial`, and `disposeTree` disposes them. three.js counts a program's users and deletes it when
the count reaches 0, so freeing the old plan before the new one is drawn deletes programs that the next
frame links again, and with `debug.checkShaderErrors` on (the default) three.js reads every new
program's status and info log, which waits for the driver to finish linking.

Measured on `elmstead@stairwell-extension`, view `se`, SwiftShader, reduced motion, median of 3
(`scripts/bench-toggles.ts`):

| Change        | ms   | linkProgram | deleteProgram | createBuffer | program status wait (ms) |
| ------------- | ---- | ----------- | ------------- | ------------ | ------------------------ |
| Diff on       | 1662 | 16          | 9             | 1021         | 1051                     |
| Diff off      | 1163 | 9           | 12            | 503          | 875                      |
| Transparency  | 1383 | 12          | 9             | 503          | 1130                     |
| Furniture off | 1117 | 9           | 9             | 503          | 885                      |

## Goals / Non-Goals

**Goals:** a toggle does only the work its switch affects; turning a switch off and on again links no
program it has linked before; every picture is the same, pixel for pixel, as a fresh load with that URL;
a rebuild refreshes everything as now.

**Non-Goals:** a faster model load, Fragments' own highlight materials, the floor-change sweep, and the style
effects' own render targets.

## Decisions

- **A view change names what it changed.** `applyViewChange` takes a set of what changed: `diff` (Diff on
  or off, a changes-panel category), `xray`, `items` (Furniture, Ground: restage the storeys) and nothing
  else for Context, which applies its own change. The steps follow from it:

  | Changed | diff refresh | Diff plan layers | dress                 | restage |
  | ------- | ------------ | ---------------- | --------------------- | ------- |
  | diff    | yes          | yes              | full                  | no      |
  | xray    | no           | no               | refade only           | no      |
  | items   | no           | no               | full while Diff draws | yes     |
  | context | no           | no               | no                    | no      |

  `style.apply`, `publishStatus` and `sunRig.apply` run for every change: they are cheap, and the style
  reads Transparency (terrain alpha) and Ground (the horizon). Rejected: diffing the view state before
  and after to infer the steps, which hides the dependency the table makes plain.

- **Transparency refades.** `dress` records which items of each model it coloured. A Transparency toggle
  then sets or resets the opacity of every other item, of the shown model and the models beneath a stack,
  and fades or restores the plan drawing (`fadePlan`), without touching the highlights, outlines or
  ghosts. It resets only the uncoloured items: `resetOpacity` on a highlighted item takes the fill out of
  its highlight, which is why `dress` resets before it colours. With nothing dressed yet, it falls back to
  a full dress.

- **Furniture and Ground restage.** `storeyMotion.apply` already shows or hides furnishings, the ground
  and the furnishing labels. The dressing depends on furniture only while Diff draws (hidden furnishings
  take no highlight, outline or ghost), so it is redone only then.

- **The plan drawing is built in layers.** Each storey's plan-layer group holds a base group (the floor
  fills) and a Diff group (the wall tops, recoloured by the diff, and the Diff's own floor, outline and
  removed layers). `labels.build` builds everything; `labels.rebuildDiff(model)` frees and rebuilds only
  each storey's Diff group, in storey order, so the overlays keep the order they would have on a fresh
  load among themselves. Dimensions, room and furnishing labels and constraints do not depend on the diff
  and stay. A full `build` still runs on a model load and a rebuild.

- **Constraints are cached per model name.** `labels.constraints(name)` keeps each fetched
  `constraints.json`; the session's rebuild notice, which already makes Diff forget a rebuilt base,
  also drops that model's constraints, so a rebuild refetches them.

- **The diff is memoised.** `diffMode.refresh(name, json)` keeps the last `{ name, json, base, diff,
parts }` and reuses `diff` and `parts` while the name, the JSON object and the base JSON object are
  the same (identity, not deep equality: a load or rebuild fetches new objects). The statuses depend on
  the categories, so they are recomputed on every refresh; that is a map over the diff, not a clip.
  `forget(name)` on a rebuild drops the base JSON and with it the memo.

- **Overlay materials are pooled.** `overlay.ts` takes fill, floor and stroke materials from a pool keyed
  by (kind, colour, width, dash, depth flags, polygon offset), and text materials and their textures from
  a pool keyed by the text, its font, fill and halo. The labels module keeps two pools per storey, from
  model to model, and frees them only when the viewer is disposed: a floor change fades one storey's
  drawings by writing their materials' opacity, so a material shared across storeys would fade the
  others too; and Transparency fades the plan layers' materials (`fadePlan`) but not the dimensions',
  so the dimensions draw from a pool of their own and never share a material with a wall top that
  happens to have the same colour, width and depth state. `disposeTree` is told to leave pooled
  materials and textures alone.
  Because a pooled material outlives every rebuild, its program never loses its last user, so a rebuild
  links nothing new and frees no programs. Within one pool every user of a material is faded together,
  so sharing it changes nothing. Rejected: keeping the old groups until the new ones are drawn (the
  count still reaches 0 once they go).

  Text planes are the one thing that grows with editing: every new dimension text is a new texture. So
  `labels.build` ends by sweeping each pool's text planes, freeing those the drawing it has just made
  did not hand out (`sweepTexts`). The text materials all share one program, and the new drawing still
  holds some, so the sweep relinks nothing.

  Pooling changes material ids, and three.js sorts opaque objects of one render order by program and
  material. The floor's coplanar runs already have their own render order and polygon offset, so the
  picture should not change; the pixel tests check it.

- **Shader checks: tried and left out.** Setting `renderer.debug.checkShaderErrors` to
  `import.meta.env.DEV` would stop three.js reading back each program's status and log in a production
  build. Measured by turning the checks off on the dev server (SwiftShader and the GPU, three runs each),
  no toggle or style switch got faster and the time in program status and log queries did not drop: the
  wait is the link itself, which the next use of the program waits for anyway. With pooling, a toggle
  links nothing new, so there is little left for it to save. Left as three.js has it.

- **compileAsync before the frame is released: tried and left out.** Awaiting
  `renderer.compileAsync(scene, camera)` after `style.setStyle`, before the hold is released, compiled
  programs the frame then did not use: the effect styles draw the scene into their own render targets,
  whose colour space and tone mapping are part of the program key, and the sun and section planes differ
  from what `compile` sets up. The blueprint switch linked 69 programs instead of 26 and took 632 ms
  instead of 359 ms; the ifc switch linked 7 instead of 2. Left out.

## Risks / Trade-offs

- **A missed dependency** leaves a stale picture: a switch that once rebuilt everything now relies on the
  table above. Mitigation: a new viewer test turns each switch on and off and compares every picture
  with a fresh load of the same URL, and the existing Diff, style, snapshot and hot-reload tests run
  unchanged.
- **The pool grows** with every distinct colour and width seen in a session, which are few; text planes
  are swept at each full build, so they stay bounded by what the current drawing shows. Freed with the
  viewer.
- **Constraints written after the IFC.** `build` writes the JSON, then the IFC, then
  `constraints.json`, and the rebuild notice follows the IFC. The viewer fetches the constraints late in
  a load, after converting the IFC, so it reads the new file; before, a later toggle would also have
  refetched it, and now only the next rebuild does. Not changed here.
- **A shared material mutated by one user** would change the others. Only `fadePlan` mutates overlay
  materials, and it does so for the whole plan at once.
