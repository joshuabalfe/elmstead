# Design

## Context

See proposal.md for the motivation and specs/ifc-viewer/spec.md for the required behaviour.

The viewer hides whole storeys by calling `FragmentsModel.setVisible` on the items whose IFC `Tag`
(their Elmstead id) belongs to each storey. `storey-motion.ts` builds that mapping once per loaded
model in `itemsOf`, then every storey choice — instant or the animated section sweep — shows and
hides those item groups. The storey selection never splits a storey's items, so there is no existing
"part of a storey" visibility.

Furnishing ids are already in the model JSON at `storey.furnishings[].id`, and the viewer reads that
JSON beside the IFC. Furnishing labels are drawn per storey in the labels module, whose
`updateAnnotationVisibility` already applies the topmost-storey, roof and walk-mode rules to the
furnishing group. Diff outlines, highlights and ghosts are built in the dresser from items grouped
by storey, and the whole dressing is rebuilt whenever a view toggle changes.

`?furniture=0|1` is taken: it has controlled furnishing labels since ELM-34. The geometry toggle
needs a separate parameter.

## Goals / Non-Goals

**Goals:**

- One flag, read everywhere furnishing geometry or labels are drawn, so the switch cannot leave a
  furnishing, label, outline or ghost behind.
- No change to storey, Diff or Transparency behaviour for other elements.
- No schema, model, IFC or plan change.

**Non-Goals:**

- Per-furnishing or per-kind selection; the switch is all or nothing.
- Regrouping the camera's framing or the compass when furniture is hidden.
- Changing the plan drawing, which is not interactive.

## Decisions

### One `furniture` view flag

The flag lives in `viewState` beside `diff` and `xray`, is read from `?furnishings=0|1` (on by
default, snapshots included), and is mirrored into the store for the switch. Toggling it goes
through `applyViewChange`, so it holds the frame, rebuilds labels and dressing, and keeps the queue
that already serialises view changes.

_Alternative:_ reusing `?furniture=` — rejected because it already means furnishing labels, and
changing it would silently alter existing links and snapshot URLs.

### Storey motion owns the item filtering

`itemsOf` caches the local ids of items whose Elmstead id is a furnishing. `unitsOf` leaves those
items out of a storey's `items` when the flag is off. Every path that shows or hides storeys then
respects the flag, including the fade sweep, without each path re-checking it. The toggle finishes
any running sweep and reapplies the storey selection instantly; when it turns furniture back on the
items rejoin their storey's group, so they reappear only on shown storeys and at the stored opacity
(Transparency keeps working).

_Alternative:_ a separate furniture module that hides items on toggle — rejected because storey
changes would immediately show them again, and every future storey path would have to remember it.

### Labels read the flag where storey rules already apply

`updateAnnotationVisibility` already computes whether a storey's furnishing labels may draw; the
flag is ANDed into that result. The **Furniture Labels** switch keeps its own visibility
state, so turning furniture off and on restores whatever the label switch asks for.

### The label switch is drawn as a child of the furniture switch

`ToolSwitch` gains a `nested` variant that indents the control and draws a connector, and
**Furniture Labels** uses it under **Furniture**, disabled while the parent is off. The
store keeps `furnishingLabels` throughout, so the child's checked state is the user's remembered
choice rather than a second copy of the parent's. Disabling, not unchecking, is the point: it says
"no effect right now" without destroying the preference.

_Alternative:_ a true cascade, where turning furniture off unchecks labels — rejected because
showing furniture again would have to guess whether the user wanted labels back, and the label
switch would lose the setting it exists to keep.

The three visible names shorten to **Room Labels**, **Furniture** and **Furniture Labels**: the old
"Show …" prefixes made the indented child overflow the bar once it was pushed right by the
connector.

### Diff dressing filters the same ids

`itemsByStatus` in the dresser takes the furnishing id set of the model it is grouping (the shown
model for added and changed, the ghost base for removed) and skips those items when the flag is
off. Highlights, outlines and ghosts are therefore all built from the same filtered groups, and the
existing re-dress on a view change keeps them in step. No separate per-object toggling is needed.

### Tests stay at the viewer's surface

The behaviour is observable through pixels and the existing label-row hooks, so tests publish a
furnished model and a stripped copy, compare `?furnishings=0` against the stripped copy, and check
that furnishing label rows report not drawn while the label switch is still on.

## Risks / Trade-offs

- **A furniture toggle during an animated storey change could flash items.** → The toggle runs
  through `applyViewChange`, which finishes the motion before reapplying.
- **A Diff outline or ghost kept from an old dressing could outlive the toggle.** → `dress` always
  undresses and rebuilds; the filter is applied inside that one build, so there is no second
  copy to hide.
- **Hiding furniture leaves the camera framed as though it were there.** Accepted: keeping the
  framing stable is less surprising than the camera jumping when a chair is hidden.
- **`__elmsteadReady` could arrive before `?walk=1` finished entering**, so a reader sees labels
  still drawn and the camera not yet handed over. → `start()` awaits `walk.enter` before the frames
  that set ready, so ready always means the viewer is in its final state.
- **Furnishing ids could exist in IFC but not in the JSON (or the reverse).** The filter is built
  from the JSON ids, like every other viewer-driven selection; items without a matching id are left
  as they are today.
