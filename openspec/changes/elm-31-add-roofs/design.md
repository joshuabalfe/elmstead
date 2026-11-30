# Design

## Context

See proposal.md, under "Why".

Elements live in a storey's arrays. The element-kind table (`src/shared/schema/kinds.ts`) feeds
the id walk, revision validation, the diff and the viewer's storey ownership. Derived geometry
lives in `src/shared/geometry/` and is shared by the writer, the round-trip and the plan. Stairs
already set the pattern for a container with parts:

- an `IfcStair` with no body;
- flights and landings aggregated under it by `IfcRelAggregates`;
- segments walked as child id nodes of the stair.

The viewer recognises presentation by colour, using `STYLES` through `styleOf`. It patches the
upward faces of what it takes to be a wall (painting them charcoal) or a slab (discarding them), so
a new element must carry a colour of its own.

Elmstead's attic gable walls already slope from the floor at the front (x = 0) and at the rear
(x = `coreW`) up to the ridge at `atticRidgeX`, `atticRidgeHeight` (3.2 m) above the attic floor.

## Goals / Non-Goals

**Goals:**

- One element that expresses a mono-pitch roof, a dual-pitch gable roof, a hipped roof and a flat
  roof, as planes.
- Store only what a builder would state about each plane: its outline, its eaves, its pitch and its
  thickness. Derive every other height.
- Give roof windows (ELM-32) a host plane with a well-defined local frame.
- Keep every model without roofs byte-identical in JSON, IFC, plans and snapshots.

**Non-Goals:**

- Roof windows or any opening in a roof (ELM-32).
- Curved roofs, dormers, and eaves, fascia, gutter or tile detail.
- A roof plan drawing, and any roof lines on storey plans.
- Deriving wall profiles from roofs, or roofs from wall profiles.
- Mitring the planes' undersides at a ridge or hip. Only their top surfaces meet exactly (see Risks).

## Decisions

**A `Roof` holds `planes`.** The shape is:

- `Roof` is `{ id, name?, planes: RoofPlane[] }`, with at least one plane.
- `RoofPlane` is `{ id, outline, eaves: { start, end }, eavesHeight, pitch, thickness }`.

The container mirrors IFC4's `IfcRoof` aggregating `IfcSlab` `ROOF`. It also gives the shared-edge
check its scope, and gives ELM-32 one place to look up a host plane by id.

Alternatives rejected:

- Bare planes directly on the storey: there is no IFC roof entity to group them, and the shared-edge
  check would have nothing to scope it.
- A parametric roof (ridge line, two pitches, hip flags): it covers fewer shapes than planes, and
  stores an outline it would then have to derive the planes from.

**The plane is defined by its underside.**

- Along the eaves line, the underside is at `eavesHeight` above the storey floor.
- It rises at `pitch` to the left of `start`→`end`, looking from `start` towards `end`. This is the
  same side convention as wall justification and door swings.
- At a plan point a perpendicular distance `d` to the left of the eaves line, the underside is at
  `eavesHeight + d × tan(pitch)`. To the right (an overhang beyond the eaves), `d` is negative and
  the underside is lower.

The underside is the datum because it is what bears on the walls: rafters on a wall plate, or the
gable top edge.

- With this datum, a roof whose pitch is derived from a gable's profile sits exactly on the gable.
- Stating the top surface instead would make the model subtract a thickness that depends on the
  pitch.
- The slab convention runs the other way (the top is stated and the slab extends down) because a
  floor's known datum is its walking surface. Each element states the surface it is known by.

`eavesHeight` is any integer mm, so a roof may drop below its storey floor. `pitch` is Deg, with
0 ≤ pitch < 90:

- 0 is a flat roof;
- 90 is excluded because tan and 1/cos diverge there;
- the bound goes into the exported JSON Schema as `minimum` and `exclusiveMaximum`.

**The thickness is measured square to the slope, and the body is swept vertically.**

- Roof build-ups are specified square to the slope, so that is how `thickness` is measured.
- The body is the plan outline lifted onto the underside, then swept straight up by
  `thickness / cos(pitch)`. Its edges are plumb, as with a rafter's plumb cut.
- Two planes meeting along a shared outline edge share a vertical face there. Their top surfaces
  meet exactly at the ridge or hip, with no gap or overlap.
- An extrusion square to the slope would leave a wedge-shaped gap or overlap at every ridge.
- The volume is `planArea × thickness / cos(pitch)`: a sheared prism keeps the volume of its
  vertical extrusion.

**IFC mapping.**

- Each roof is an `IfcRoof` contained in its storey, with `Tag` = id, `Name` = name or id, and no
  `Representation`.
- `PredefinedType`:
  - `FLAT_ROOF` when every plane has pitch 0;
  - `SHED_ROOF` for a single pitched plane;
  - otherwise `NOTDEFINED`.

  Telling gable roofs from hipped roofs is not attempted.

- Each plane is an `IfcSlab` `ROOF` with its own `Tag` and `Name`. One `IfcRelAggregates` per roof
  links it to its planes.
- A plane's body is an `IfcExtrudedAreaSolid` built as follows:
  - Its `Position` lies in the underside plane:
    - origin at the eaves line's start, at `eavesHeight`;
    - local X along the eaves;
    - local Y up the slope;
    - local Z the plane's upward normal.
  - Its profile is the outline mapped into that frame: the true shape, with uphill plan distances
    scaled by 1 / cos(pitch).
  - Its `ExtrudedDirection` is global +Z expressed in the local frame, which is oblique and
    `(0, −sin p, cos p)` for pitch p.
  - Its `Depth` is `thickness / cos(pitch)`.

  IFC4 permits an oblique `ExtrudedDirection`, provided it is not parallel to the profile plane.

- Planes carry the `roof` surface style. `src/shared/geometry/roof.ts` computes the frame, the
  mapped profile and the volume, and the writer and the round-trip both call it.

**Checks.**

- Roof and plane ids join `idEntries` through new `roof` and `roof plane` node kinds. Planes are
  walked as children of their roof, like stair segments.
- Plane outlines join the simple-polygon rule.
- A zero-length eaves line is an ERROR. It has no direction, so it cannot define the slope.
- Shared edges:
  - Within one roof, any two planes whose outlines share an edge (the same two endpoints, in either
    order) must have underside heights within 1 mm of each other at both endpoints. Otherwise it is
    an ERROR against the later plane, naming the other.
  - With equal thicknesses, the top surfaces then meet too. Differing thicknesses are allowed and
    leave a step, which is visible and intentional.
  - The check is limited to exactly shared edges. It catches a mistyped pitch or eaves height at a
    ridge without needing polygon clipping.

There are no checks for whether a roof bears on its walls, or for clearance. Bearing is
eye-checked.

**The roof colour.**

- Add `STYLES.roof`, a tile red such as `[0.62, 0.30, 0.22]`, at least 0.02 in RGB distance from
  every other entry. The nearest is `door`, about 0.13 away.
- `styleOf` then recognises roof material as `roof`, which is neither `wall` nor `slab`, so the
  plan style never paints its top charcoal or discards it. A roof keeps its IFC colour in every
  style, as a railing does.

**Plans.** `renderPlan` and the shared overlay renderers ignore `roofs`:

- A storey plan is a horizontal cut at about 1.2 m, and the roof lies above it.
- The SVG has no roof groups, and the drawing extent is unchanged.
- A plan of a storey with a roof is byte-identical to the plan of the same storey without one.
- A roof plan, and dashed roof lines over a plan, are follow-ups.

**Viewer.**

- Storey ownership needs no roof code. The viewer's owner map is built from `idNodes`
  (`engine.ts`, `storeyIndex`), so once the id walk yields roofs and planes, a roof hides with its
  storey. A browser test confirms it.
- Drawn roofs' outline points go into `shownBox` (`engine.ts`), so an overhang is framed; a hidden
  roof's do not, so its overhang never widens the frame. The cache is keyed on the Roof notch too.
  Choosing a notch never re-frames the camera, so this does not move it.
- **The Roof notch.** A roof sits above its storey's ceiling, so it is shown by the storey slider
  rather than by a separate switch. A model with a roof gets one more notch, **Roof**, above its
  topmost storey (the notch's value is `@roof`, which no storey id can be, since ids are kebab-case):
  - Choosing it shows every storey and every roof, with the usual section sweep, and writes
    `?roof=1` with no `storeys`. Choosing any storey clears `roof`.
  - Arrow Up from the topmost storey chooses it, and Arrow Down from it chooses the topmost storey.
  - **Which roofs are drawn:** a roof on storey S is drawn when S is shown and either the Roof notch
    is chosen or a storey above S is shown. The main roof therefore appears only on the Roof notch,
    and a single-storey outrigger's roof appears once the slider reaches the storey above it, which
    is how the building looks at that level.
  - **Defaults:** interactively the viewer opens on the topmost storey, so the top view reads as
    that storey's plan. In snapshots with no `?storeys=` it opens on the Roof notch, so `render`'s
    snapshots show the roof. `?roof=0|1` overrides either. A `?storeys=` selection opens on that
    selection, with the Roof notch only when `roof=1` is also given, so the plan-versus-3D test,
    which names one storey, never draws that storey's roof.
  - **The sweep:** each storey's roofs are a unit of their own in `storey-motion.ts`, keyed
    `roof:<storey>`, fading and sweeping like a storey, because a roof's visibility can change
    while its storey stays shown (an outrigger's roof appearing as the first floor is chosen). The
    section plane's height includes a drawn roof's highest point (`roofTop` beside `storeyTop` in
    `src/frontend/lib/storeys.ts`); `storeyTop` itself leaves roofs out.
  - **Rejected:** a separate Show Roof switch with a default tied to the presentation. It was
    implemented first and replaced at the owner's request: the slider already answers "how much of
    the building do I see", and a separate switch duplicated that with its own default rule.
- Diff colouring has to reach the planes:
  - The diff compares a roof as a whole, as it does a stair, so it reports a changed roof under the
    roof's id.
  - The viewer colours meshes by matching IFC `Tag`s against those ids (`statusById` in
    `src/frontend/lib/diff.ts`, and `itemsByStatus` in `dress.ts`). The `IfcRoof` has no geometry,
    and its meshes carry the plane ids, so a changed roof would be listed but never coloured, and a
    removed roof's ghost would draw nothing.
  - The fix: `statusById` gives each roof plane its roof's status, taking the planes from the kind
    table's children, so planes need no special handling.
  - Stairs have the same gap today (a changed stair's flights are not coloured). Fixing stairs too
    costs one line here, but it is a change to stair behaviour, so it is left as a follow-up rather
    than bundled in.
- Hover labels and revisions need no roof-specific code: they read IFC tags and the kind table.

**Model: the Elmstead attic.**

- `shared.ts` derives a front pitch, `atan(atticRidgeHeight / atticRidgeX)`, and a rear pitch,
  `atan(atticRidgeHeight / (coreW − atticRidgeX))`. Both are about 35.3°:
  - `coreW` is 9025 and `atticRidgeX` is 4512, so the rear run is 4513 and the two pitches differ
    slightly.
  - Because each pitch comes from the constants, the underside follows the gable top edges exactly.
  - Reusing the front pitch at the rear would miss the ridge by about 0.7 mm. That is inside the
    shared-edge check's 1 mm tolerance, so the check would not catch it, and the model must derive
    both.

  `shared.ts` also records a provisional `atticRoofThickness` of 200 mm, flagged for the owner.

- `roof-attic` has two planes:
  - The front plane has its eaves along x = 0, running from (0, `coreD`) to (0, 0). Its left is
    +x, and its outline runs from x = 0 to `atticRidgeX`.
  - The rear plane has its eaves along x = `coreW`, running from (`coreW`, 0) to (`coreW`, `coreD`).
    Its left is −x, and its outline runs from `atticRidgeX` to `coreW`.
  - Both have `eavesHeight` 0, matching the gables, which run to the floor.
  - Both outlines span the gable walls' outer faces in y and share the ridge edge at x =
    `atticRidgeX`.
- The front parapet (700 mm high, 450 mm thick) stands at the front edge. The roof underside is
  only about 320 mm up at its inner face, so the roof passes through the parapet. This is accepted for this pass and eye-checked; a parapet gutter is out of scope.

## Risks / Trade-offs

- **web-ifc meshing the oblique extrusion: checked.** A probe gave web-ifc 0.0.80 a hand-written
  `IfcSlab` `ROOF` extruded at 35° with `ExtrudedDirection` global +Z in its local frame:
  - It meshed the plane at the expected volume, 2.92986 m³ against 2.92986 m³.
  - Its plan extent was exactly the 3000 mm outline, so the edges are plumb.
  - Its top at the ridge was at the predicted 2345 mm.
  - The same solid extruded square to the slope had the same volume but overhung by 115 mm
    (200 · sin 35°). This confirms that the IFC test must assert the extrusion direction.

  What remains is that the viewer, which meshes through Fragments, could still differ. Eye-check a
  single plane in the viewer first. The fallback is an `IfcFacetedBrep` of the prism, which needs
  no schema change.

- **The underside, not the top, is the datum.** This could surprise a modeller who measured a roof
  from outside. The docs and the helper's JSDoc state it, and the Elmstead model shows the
  derivation.
- **Undersides at a ridge are not mitred.** With plumb sweeps, two planes share a vertical face
  below the ridge, so the undersides meet in a V with a vertical web between them. That reads
  correctly from outside and from below.
- **Opening on the topmost storey may hide a roof mistake.** The snapshots show roofs, and the Roof
  notch is one Arrow Up away.
- **Elmstead's snapshots change.** The corner and top snapshots now show the roof. Regenerate and
  review them. The example cottage has no roof, so its IFC is diffed byte-for-byte before and
  after.
- **Merge conflict with ELM-30 (furniture, PR #84).** Both touch `kinds.ts`, `ids.ts`, the store
  and the toolbar. The change merged second rebases.

## Migration Plan

This change adds an optional array, a style entry and a Roof notch in the storey selector. No existing model must
change. Rolling back removes them, and any model that used `roofs` would then fail validation until
it drops them.

## Open Questions

- The Elmstead roof thickness (200 mm) and the ridge position are provisional, pending the owner's
  measurements.
- Whether storey plans should later show roof lines (dashed, or the 1.5 m headroom line in the
  attic) is a follow-up, not part of this change.
- A changed stair's flights are not coloured in Diff mode, for the same reason a roof's planes
  would not be. That is a follow-up for stairs.
