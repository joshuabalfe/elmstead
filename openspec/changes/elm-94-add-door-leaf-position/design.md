# Design

## Treatment sheet

- **Shape.** `Door.leafAt?: { face: "left" | "right"; setback?: Mm }`, with `setback` ≥ 0 and
  defaulting to 0. `face` is the wall's own left or right, looking from its start to its end, as
  `Recess.face` and `Window.reveal.face` are. A refine allows it on rolling doors only.
- **IFC.** The `IfcDoor` placement's across coordinate is `doorLeafAcross(w, d)`.
  - For a door with `leafAt`, that is `face − (setback + 35)` on the left and `face + (setback + 35)`
    on the right. 35 is half `DOOR_BODY_DEPTH`, which is 70: the deeper of the 70 mm frame and the
    50 mm leaf.
  - Otherwise it is the wall's middle, as before.
  - The opening's void is unchanged, so the remaining depth reads as a reveal.
  - The round-trip volumes do not depend on the position.
- **Plan.** `drawRollingDoor` draws at `doorLeafAcross`. The 60 mm guide blocks are centred on it,
  so they stay inside the wall when the 70 mm body does. The wall-top gap overlay uses the same
  function, so the viewer follows.
- **Viewer.** Nothing of its own: the 3D comes from the IFC and the symbols from the plan code.
- **Checks.** `setback + 70 > thickness` is an ERROR on the door.
- **Colour, revisions, the diff, plan-versus-3D.** Unchanged: this is a new field on an existing
  type, with no new kind.

## Why only rolling doors

- A hinged door's plan symbol already hinges at the face it opens towards. Its IFC leaf at the
  middle is a separate, known simplification. Moving the leaf would need the swing symbol and the
  IFC to agree on more than depth.
- Sliding doors spread their tracks across the wall.

Widening `leafAt` to those doors is a later change, when a model needs it.
