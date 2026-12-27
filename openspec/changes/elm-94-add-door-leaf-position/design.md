# Design

## Treatment sheet

- **Shape.** `Door.leafAt?: { face: "left" | "right"; setback?: Mm }`, with `setback` ≥ 0 and
  defaulting to 0. `face` is the wall's own left or right, looking from its start to its end, as
  `Recess.face` and `Window.reveal.face` are. A refine rejects it on a doorway, which has no leaf.
- **IFC.** The `IfcDoor` placement's across coordinate is `doorLeafAcross(w, d)`.
  - For a door with `leafAt`, that is `face ∓ (setback + body / 2)`, where `body` is `doorBodyDepth`: 70 mm
    with a frame (the deeper of the 70 mm frame and the 50 mm leaf) and 50 mm, the leaf alone,
    without one (review).
  - Otherwise it is the wall's middle, as before.
  - The opening's void is unchanged, so the remaining depth reads as a reveal.
  - The round-trip volumes do not depend on the position.
- **Plan.** `drawRollingDoor` draws at `doorLeafAcross`, and hinged and sliding symbols follow it (below). The 60 mm guide blocks are centred on it,
  so they stay inside the wall when the body does. The wall-top gap overlay uses the same
  function, so the viewer follows.
- **Viewer.** Nothing of its own: the 3D comes from the IFC and the symbols from the plan code.
- **Checks.** `setback + body > thickness` is an ERROR on the door.
- **Colour, revisions, the diff, plan-versus-3D.** Unchanged: this is a new field on an existing
  type, with no new kind.

## Hinged and sliding doors

The owner asked for this on 27 Dec 2026, after the first version allowed rolling doors only.

- **Hinged.** The plan has always hinged a door on the wall face it opens towards, while the IFC
  centres the leaf. With `leafAt`, the plan hinges it on the leaf body's own face on that side,
  `doorLeafAcross ± body / 2`. A door flush with the face it opens towards (`setback` 0) therefore
  draws exactly as before, and its IFC now agrees with the plan.
- **Sliding.** The IFC writes all the leaves in one plane, which `leafAt` moves. The plan spreads
  one track per leaf across a band: normally the whole wall, and with `leafAt` the door's body, where
  the IFC writes the leaves. A wider band, such as half the wall, was the first cut; review found it
  drew tracks where the 3D had no leaves. It never runs past the far
  face.
- **Default.** A door without `leafAt` stays centred (owner). Defaulting hinged doors to the face
  they open towards is a separate decision, because it would change every model's doors.
- **Helper.** `leafAt(wall, { face, setback? })` turns a compass face into left or right with
  `swing()`'s own `sideOf`. A diagonal wall, or a face the wall runs along, throws, so give `left`
  or `right` there.
