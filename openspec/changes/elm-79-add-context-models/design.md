# Design

## Context

See proposal.md for why. What the code does today that shapes the approach:

- A model is a folder under `models/`, named by that folder. `build` writes `out/<name>.building.json`
  and `out/<name>.ifc`, a revision is `<model>@<revision>`, and the viewer's model picker lists every
  IFC in `out/` (`src/backend/paths.ts`, `src/frontend/lib/model-session.ts`).
- Everything downstream of the JSON assumes one `BuildingModel`: the IFC writer, the ground, the
  checks, the plan, the viewer's storey selector and framing.
- The viewer already loads a second Fragments model beside the shown one: Diff's removed-element
  ghosts load the base by name (`loadResident`) and add its object to the scene
  (`src/frontend/scene/dress.ts`).
- The section sweep is a global renderer clipping plane, so any mesh in the scene is cut by it. The
  sun's shadow camera is fitted from the shown model's JSON extent.
- The ground is derived from a model's own footprint and sunken slabs (`groundSurface`), and written
  into its IFC as a terrain element.

## Goals / Non-Goals

**Goals:**

- A surrounding building is a real model: it has storeys, stairs, railings, a basement and a ground,
  is checked and rendered on its own, and has its own revisions.
- Referring to one adds nothing to the referencing model: not its elements, extent, checks,
  constraints or diff.
- A neighbour's lightwell, steps and railing are visible beside Elmstead, in 3D and on the plan.

**Non-Goals:**

- Editing a context model through a revision of the referencing model.
- Drawing a context model's own context: a reference is drawn one level deep, though it is built.
- Windows on a neighbour counting for the 45° and 25° rules. That is a later change on top of this.
- Putting context in the referencing model's IFC.
- A street generator or repeating one neighbour along a terrace.

## Decisions

### 1. Refer to a model; do not embed it, and do not add massing

A context model is a name and a placement in the referencing model's JSON. The other model stays in
its own folder and `out/` files.

- **Why not massing (ELM-73):** blocks, roofs and dormers cannot say a lightwell without copying
  stairs, railings, storeys and a ground into a second, smaller schema that then has to keep up.
- **Alternative: a second `building` inside the same model.** `BuildingModel` holds one building
  through the whole pipeline, so every stage would need to learn about two. Far larger.
- **Alternative: embed the neighbour's JSON.** Duplicates it into every referencing model's JSON and
  every revision's, and stops the neighbour being viewed or revised alone.
- **Alternative: one shared site frame.** No placement to store, but every model's origin must be
  agreed up front and Elmstead's plan origin would have to move.

### 2. Placement: an offset, a rotation and a datum

`at` is where the referenced model's origin stands in the referencing plan, `rotation` turns it
counter-clockwise about that point, and `elevation` lifts its datum. The referenced model's own
files never change. The transform is a pure function (`src/shared/geometry/placement.ts`) that the
checks, the ground, the plan and the viewer all use, so they agree.

### 3. Resolving, building and watching

A reference's `model` is looked up by output name among the models under `models/` (a folder's name,
as `modelName` gives it), splitting off `@revision` and resolving it with the existing revision
paths. Zero or several matches are errors. The CLI keeps a stack of models being built: building a
model first builds each of its references, in order, and a name already on the stack is a cycle.
`watch` records each model's references and rebuilds referrers when a referenced model's files
change. A model's references are read from its loaded model, so a model with none costs nothing.

### 4. The IFC: one file per model

The referencing model's IFC does not contain its context. The viewer loads the referenced model's IFC.
One exception: the referencing model's **terrain** element has holes for the context models (decision
5), so it is built knowing the referenced models' footprints. Everything else in the IFC is as before.

- **Alternative: merge each context model into the referencing IFC as another `IfcBuilding`.** One
  file for other tools, but every build would rewrite its neighbours, their storeys, ground and checks
  would have to be kept out of the referencing model's, and the neighbour could not be built alone.
  Rejected, and the neighbour's own IFC is a complete IFC for any other tool.

### 5. The ground has holes for context models

`groundSurface` gains an optional list of placed footprints, the context models' wall outlines and
sunken slabs transformed by their placement, and cuts them as it cuts the building's. The CLI loads
each referenced model's JSON to give it. The viewer fetches the same JSON so its horizon field and the
sun's ground decal agree with the IFC. A context model's own terrain element is hidden in the viewer.

### 6. The viewer: a second resident model, pale grey, placed by a matrix

`src/frontend/scene/context-models.ts` loads each context model's IFC with the existing
`loadResident`, as Diff loads a ghost, and adds its object under a group whose matrix is the placement.

- **Material:** `highlight` over every item with one pale grey, `renderedFaces` front, opacity 1. It
  is opaque, so the overlap and inside-face problems of a see-through tint (ELM-73's two-pass draw)
  do not arise, and a lit grey shows steps and railings as shapes. The effect styles classify the
  highlight colour, as they do for Diff's ghosts, so each style's palette needs a `context` fill.
- **Out of the picture:** the context model's terrain element, its labels, plan layers and outlines.
- **Sweep:** the global clipping plane cuts it. **Storeys:** its units are never given to the storey
  selector, so a choice leaves it alone.
- **Hover:** the context model is raycast with the shown one, the nearer hit wins, and the label is
  "<name> (context)".
- **Sun:** the sun rig marks its tiles as casters and not receivers, as it marks the shown model's,
  and the shadow camera is still fitted to the shown model's extent plus the reach of shadows.
- **Switch:** `?context=0|1`, following `ground`, with `toggleRestaged`'s pattern.

The framing, storey choice, constraints, labels and Diff read the shown model's JSON and units only,
so they exclude context without a change, and a test proves it.

### 7. The plan draws the placed wall footprints the cut passes through

`renderPlan` takes the loaded context models as an option (the CLI supplies them from the same
loaded JSON; the viewer's overlay and the plan-versus-3D comparison supply none). For each context
model it picks the storeys whose height range, on the referencing datum, holds the plan's cut
height, transforms their wall and slab footprints, and draws them grey in a band of 2000 mm beyond the
drawing extent, clipped to it with a break line, and one label for the model. The band widens the
sheet and not the extent, as railings do.

### 8. Checks that need the filesystem live beside the loader

Missing, ambiguous and cyclic references need the models folder, so they are reported while
resolving, as a model that fails to load is. The overlap check is a pure function of the referencing
model and the placed footprints. Ids and revisions: a context entry has its own id kind with no
place, so an edit naming one fails loudly, and a revision inherits its base's references.

### 9. This supersedes ELM-73

ELM-73's draft PR is closed once this is agreed. Its tested viewer ideas carry over (hover, sweep,
shadows, switch, plan band, building box for the sun), but its schema, geometry, IFC and two-pass
tint are replaced by the above.

## Risks / Trade-offs

- [A second Fragments model may not take the sun rig, the effect styles or the sweep as the shown one
  does] → Task 6.1 is a spike that loads the neighbour beside Elmstead in every style with the sun on
  before the rest of the viewer work. The fallback for an effect style is a single flat grey.
- [Building a referencing model builds its references, so a broken neighbour breaks Elmstead's build]
  → The error names the reference and the neighbour's issues, and the neighbour can still be built
  alone.
- [A neighbour from memory looks authoritative] → The neighbour model's `note` and its folder's
  header comment say what is measured and what is not. Context never carries constraints into the
  referencing model.
- [Two models share names in the picker] → A context model also appears in the model picker, because
  it is a model. That is intended: it can be viewed and revised alone.
- [ELM-73's closing discards its unmerged work] → The branch stays for reference, and the pieces above
  are reused.

## Migration Plan

`context` is optional and additive, so `schemaVersion` stays 1. A model with none is built, drawn and
checked as before, and no other model's output changes. `schema/building.schema.json` is regenerated.
Rollback is reverting the change; no stored data depends on it.

## Open Questions

- The neighbour's dimensions: the rear extension's depth and height, its dormers, whether its ridge
  lines up with Elmstead's, and the lightwell's size, steps and railing. Tasks 7.1 and 7.2 start from
  a mirror of Elmstead and ask the owner for any of these they know.
- Whether a context model's revision should be chosen in the viewer's revision tree, or only by the
  name in the reference. This change takes only the name.
