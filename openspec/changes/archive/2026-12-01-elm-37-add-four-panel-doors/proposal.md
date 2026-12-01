# Proposal

## Why

Every internal door in the example models is drawn as a flat 50 mm slab, so in the 3D viewer they all
read as plain brown boards. The user wants internal doors to look like four-panel doors in 3D. They
see this as a rendering concern, not a modelling one: a model should not have to say "this door has
panels", door by door or design by design.

No schema change is needed, because the model already says enough. Each storey's rooms say what is
inside the building, so a door with a room on both sides of its wall is internal, and a door with
outdoors on one side is external.

## What Changes

- The IFC writer draws a door's leaf as a four-panel door when the door is internal. A door is
  internal when its wall has a room of its storey on both sides at the door's centre. The layout is
  fixed:
  - a framework of stiles, rails and muntins, 100 mm wide and as deep as the plain leaf (50 mm);
  - two columns of equal width and two rows, the upper panels taller than the lower;
  - a 20 mm panel in each cell, centred in the leaf's depth, so recessed on both faces.
- Every other door (external, in a wall with no room beside it, or too small for the panels) keeps
  its plain leaf, exactly as before. A doorway has no leaf.
- The pieces tile the leaf without overlap, so the door is still one `IfcDoor` with the same
  handing, frame and placement. The framework keeps the door colour. The panels get one new,
  darker brown, `doorPanel`, so they read as set back (with one colour, straight-on lighting hides
  the recess). The viewer reads the IFC, so it shows the panels with no change of its own.
- Round-trip: a panelled door's expected volume is the framework at 50 mm plus the panels at 20 mm,
  plus the frame as before. The round-trip decides "internal" with the same rule as the writer.
- No schema, model, helper or check changes: the example models are unedited, and the model files
  stay byte-identical. The IFC of a model with internal doors changes, and nothing else does: the
  plan shows the leaf outline and swing, and panels are an elevation detail.
- Update the docs and tests.

Out of scope:

- a way for a model to turn panels on or off, or to choose a layout, count or rail width (the
  fixed layout can grow options later, from the schema, if a model needs them);
- door furniture (handles, hinges, letterboxes), mouldings, and raised or bolection profiles;
- panels that differ front and back, or glazed panels;
- showing panels on the plan or in an elevation drawing;
- rooms across storeys: only rooms of the door's own storey count.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ifc-export`: a panelled internal door's body.
- `ifc-verification`: a panelled door's expected volume.

## Impact

- `src/shared/geometry/door.ts` (internal-door rule, panel layout), `src/backend/ifc/writer.ts`,
  `src/backend/ifc/roundtrip.ts`.
- `docs/ifc.md`, `docs/rendering.md` (if it describes the 3D door), tests.
- The IFC output of Elmstead and Williamson Street. No schema, model, plan or viewer code.
