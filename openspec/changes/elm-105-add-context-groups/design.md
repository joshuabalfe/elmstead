# Design

## Context

Context models are listed flat in a model's `context`. The viewer loads each one's IFC beside the shown
model (`scene/context-models.ts`) and flips every loaded model's `object.visible` with one flag,
`viewState.context`. That flag also decides three things that are not the models themselves:

- the ground's holes, computed in the browser by `groundSurface(model, activeContext())`, where
  `activeContext()` is the list of each context model's footprint (`GroundContext`) while Context is on
  and empty while it is off;
- the ground line, which follows those holes (`style.setContext`);
- the ground infill, one IFC piece (`ground-context-infill`) that `storey-motion.ts` shows while Context
  is off.

See proposal.md for why. The plans and the snapshots draw all context and have no switch, so they are
untouched.

## Goals / Non-Goals

**Goals:**

- Each group can be hidden alone, and the ground, the ground line and the shadows agree with what is drawn.
- A model with no groups looks, builds and writes IFC exactly as today.

**Non-Goals:**

- Groups in the plan drawings, and nested groups.
- Remembering the choice between sessions: the URL carries it, as the other switches do.

## Decisions

**Approaches considered.** (1) A `group` on each context entry, with the viewer building its checkboxes
from them. (2) Grouping in the viewer alone, by a naming convention on the entry ids (`context-back-street-*`).
(3) A new top-level `contextGroups` array that entries refer to. I chose (1): the model owns what belongs
together, as it owns everything else about its context. (2) breaks on the first id that does not follow the
convention, and hides the grouping from the schema and the checks. (3) adds a second list to keep in step
with the first, for a group that is only a name; AGENTS.md says to keep the schema small.

**`group` is a display name, and its identifier is derived.** `group: "Culver Park"` is shown as written and
is `culver-park` in the URL and the IFC. Alternative: a kebab-case id plus a separate label, which is two
fields for one idea. The cost is that two names can give one identifier, so the checks report that.

**Ungrouped entries are the group `Other`.** The viewer then has one rule: every entry is in a group.
A model with no groups has one group, so it shows no checkboxes and behaves as today. Alternative: ungrouped
entries only follow the master switch, which needs a second kind of entry in every place groups are used.

**The master switch is derived from the groups.** The viewer keeps one on/off flag per group. **Context** is
on while any group is on; turning it off hides all, turning it on while all are hidden shows all; unchecking
the last group turns it off. `?context=0` stays "everything off". Alternative: keep `viewState.context` as a
second flag beside the groups, which gives the state "master on, every group off" with no meaning.

**The URL lists the hidden groups: `contextOff=a,b`.** A group added to a model later is then shown by
default, and old links keep working. Alternative: list the shown groups, which hides every new group.

**The infill is written once per group.** `groundInfill(model, context)` is called for each group with only
that group's footprints, and the piece is tagged `ground-context-infill:<identifier>`. The viewer shows the
piece of each group that is off. The holes are computed in the browser from the footprints of the groups
that are on, so no other geometry changes. A model with no groups keeps the single untagged piece, so its
IFC does not change. Alternative: one infill piece, with the browser cutting it to the hidden groups'
footprints: that moves IFC geometry work into the browser and shows a different ground in the IFC than in
the viewer. Where two groups' footprints overlap, each piece covers the overlap; both are drawn only while
both groups are off, when the overlap is ground in either case. A group's piece has no hole where another
group's building stands, as the single piece has none today.

**Each context model keeps its own visibility.** `context-models.ts` records each loaded model's group and
sets `object.visible` from its group's flag. The sun's casters and `window.__elmsteadContext` (which lists
what is drawn) follow it, and the sun re-reads its casters when a group changes, as it does for the switch
now. Hover does not follow it: `scene/identify.ts` raycasts every loaded context model, where
`scene/measure.ts` keeps only those with `object.visible`. Whether a hidden model is picked today, with the
switch off, is not tested and was not checked, so hover filters by `object.visible` the way measure does
(which is also right for the switch). The sun's `contextCasters` count is of all tiles, hidden or not, so the
test for "a hidden group casts nothing" reads the shadow, not that count.

**The pavement is split at the Culver Park street line.** The pavement is one slab that goes along the
terrace front, round Elmstead's corner, back along its end wall and the tapered boundary, and then on to
the front of the Culver Park houses. By the owner's rule (a pavement round a building's corner belongs to the
street its front faces) the first three runs are Picton Road's. The cut is the street line `x = streetX`
(the one `back-street.ts` gives the houses' plots). Picton Road's slab ends there; Culver Park's is the strip
`streetX ≤ x ≤ streetX + 1300` that runs along the houses, with its inner edge on the line and its far end
level with No 5's, as now. The cut point is rounded to the millimetre like every other point, so the two
slabs share their edge on the line exactly, with no gap. Rounding bends the outer kerb by under 0.5 mm at the
cut (checked on the model's numbers: the cut at (53700, 1587) against 1586.5 on the old straight edge, about
0.011 m² less pavement in 141.8 m²), so the two together match the old outline to within a millimetre, not
exactly. Alternative: cut where the pavement turns its last corner, which leaves the Culver Park houses'
frontage as a sliver. The geometry moves to a module both models import; nothing about it changes.

**Output names.** `pavement` becomes `pavement-picton-road` and `pavement-culver-park`, folders under
`models/elmstead/context/`. Their entries are `context-pavement-picton-road` and
`context-pavement-culver-park`. The stale `out/pavement.*` is git-ignored and is left to a clean.

## Risks / Trade-offs

- **ELM-104 (#320) edits the same `context` array** → whichever merges second adds the Trafalgar Road
  terrace's group; until then that terrace shows under **Other**, which is accurate if unhelpful.
- **Hole and infill drift:** the browser computes holes and the IFC writer computes infill from the same
  footprints; a group filtered in one and not the other would leave a gap or a double ground → both take
  the group from the same `GroundContext` field, and a test hides each group in turn and checks the ground
  has no hole and no overlap where it stood.
- **A model with many groups crowds the toolbar** → the list is plain checkboxes and scrolls; a dropdown is
  a later change if a model needs it.

## Open Questions

- The look of the checkbox list: under the **Context** switch as a short column (below), or in a popover
  from it. The first is built; changing it later touches `Toolbar.tsx` and its CSS only.

```
Context            [ On ]
  ☑ Picton Road
  ☐ Culver Park
```
