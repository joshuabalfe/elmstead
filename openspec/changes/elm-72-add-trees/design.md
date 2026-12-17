# Design

## Context

See [proposal.md](proposal.md) for why. The parts this builds on:

- **Element kinds.** `StoreySchema` in `src/shared/schema/schema.ts` lists the storey collections;
  `STOREY_KINDS` in `src/shared/schema/kinds.ts` drives the id walk, revisions and the diff, and
  its type fails if a collection is missing. The id walk is the only enumeration of node kinds.
- **The nearest shape.** A furnishing is a thing at a plan point with an optional
  `elevationOffset`, and a downpipe is a vertical round tube. A tree is a vertical round trunk
  with a rounded canopy, at a point. The gutters and downpipes change (ELM-48) is the precedent
  for the checklist: new storey array, one shared-geometry module, a style, a round-trip volume,
  a plan group and framing.
- **The ground and the garden.** The writer already writes one `IfcGeographicElement` (`TERRAIN`)
  in the site (`writer.ts`). Elmstead's garden is a storey 1.2 m below the ground floor with a
  grass slab, no walls and soil borders, so a tree stands on that storey and its elevation is the
  storey's.
- **What the IFC writer can draw today.** Extruded profiles, including `IfcCircleHollowProfileDef`
  for the downpipe, but no sphere, revolve or tessellated body.
- **The sun.** Hidden storeys cast shadows (ELM-56), and the ground extends to the longest shadow
  (ELM-66), so a tall tree is part of the shadow story with no extra work.
- **One extent table feeds several things.** `STOREY_EXTENTS` (`src/shared/geometry/extent.ts`) gives
  every collection's footprint, top and underside. `storeyTopMm` reads it, and three things read
  `storeyTopMm`: the building's top (`buildingTopMm`, so the ground's shadow reach), a storey's
  `groundStatus` (the IFC's `AboveGround` and the plan's title block) and the viewer's section-plane
  height (`storeySectionTop`). Downpipes already needed an option (`{ downpipes: false }`) for the
  last one. Elmstead's `groundLevel` is the street floor and its garden is below it, so a tree
  reaching above the street would turn the garden from `FALSE` to `UNKNOWN`.
- **The round trip is keyed by `Tag`.** `ElementGeometry` sums every mesh that shares a Tag, so
  the round-trip check sees a tree as one volume, not as a trunk and a canopy. It already allows
  for circle meshing with `hollowCircleMeshed`.
- **Typed tables.** Besides `STOREY_KINDS`, a new collection fills `STOREY_WRITES`,
  `EXPECTED_VOLUMES`, `IFC_TREATMENT`, `CHECKS_BY_COLLECTION`, `PLAN_COLLECTIONS`, `STOREY_EXTENTS`
  and `ROOF_PARTS`, and a new `STYLES` entry fills `FILLS` in the blueprint palette
  (`Record<MaterialKind | "other", Fill>`).

## Goals / Non-Goals

**Goals:**

- A `tree` type that is correct in the IFC, plan and viewer, in the class the standard provides.
- Every dimension derived from the stored values in one shared geometry module, so the checks,
  writer, round-trip, plan and viewer cannot disagree.
- A tree that is explicit about its size: no defaults hidden in the schema.
- Models without trees stay byte-identical.

**Non-Goals:**

- Botanical data, species catalogues or planting schedules.
- Other plants (shrubs, hedges) and other canopy shapes. A later change can add a `form` or a
  second element; this one keeps the schema small.
- Checking a tree against the building, the ground or other trees.
- Changing Elmstead's model or recording constraints for it.

## Decisions

### 1. Why a new type

Nothing existing can say it without misdescribing the building. A furnishing is
`IfcFurniture` from a fixed catalogue of indoor kinds, and a tree is not furniture. A beam,
downpipe or column is a building or distribution element. A slab `material` describes a surface,
not a thing standing on it. A new element is the only option, and `IfcGeographicElement`
is the IFC4 class meant for it.

### 2. The shape: four lengths and a point

`id`, `name?`, `at`, `elevationOffset?`, `trunkDiameter`, `trunkHeight`, `height`,
`canopyDiameter`. All lengths are `Mm`, as everywhere in the schema, and all required except
`elevationOffset`, which defaults to 0 as a furnishing's does. `trunkHeight` is the clear stem and
`height` the whole tree, so "a 7 m tree with a 2 m stem" reads straight off a survey or a tape.

_Alternatives:_ a `kind` catalogue (oak, birch) with default sizes, as furnishings have. Rejected:
a catalogue invents sizes for a thing whose size is the measurement. A `radius` instead of a
diameter. Rejected: the schema's other round things (`Downpipe.diameter`) use diameters, and a
survey gives a spread.

### 3. Trunk and canopy: the trunk runs up into the canopy

The trunk is a cylinder from the foot to the canopy's centre, `(trunkHeight + height) / 2`. The
canopy is an ellipsoid with horizontal diameter `canopyDiameter`, spanning `trunkHeight` to
`height`. The part of the trunk inside the canopy is hidden, so the trunk is never visibly detached.

A trunk that stopped at `trunkHeight` would leave a gap between its top edge and the ellipsoid's
underside of `b * (1 - sqrt(1 - (r / a)^2))`, where `a` is the canopy's radius, `b` its half-height
and `r` the trunk's radius. That is 5 mm for a 300 mm trunk under a 5 m canopy, but 83 mm for a
600 mm trunk under a 1.5 m, 2 m-high canopy, and the whole canopy height when the trunk is as wide
as the canopy, which the checks allow. Running the trunk to the centre costs nothing: the two
solids overlap, but the round trip sums meshes per `Tag`, so the expected volume is the trunk's
plus the canopy's with no union to compute.

### 4. IFC: `IfcGeographicElement` `USERDEFINED` ("Tree"), in the storey

IFC4's `IfcGeographicElementTypeEnum` has only `TERRAIN`, `USERDEFINED` and `NOTDEFINED`; `VEGETATION` arrived
in IFC4X3, which the writer does not target. A tree is therefore `USERDEFINED` with `ObjectType` `Tree`.

Contained in the storey it stands on, like every other storey element, rather than in the site
like the derived ground. The viewer's storey ownership, hiding and framing all key on containment,
so a site-level tree would need a second path through every one of them. Its placement is the foot
of the trunk, so the element's origin is where it touches the ground.

_Alternative:_ contain it in the `IfcSite`. Rejected for the viewer reason above; IFC allows both,
and a reader that wants all vegetation filters on the class.

### 5. The bodies, to be measured first

The writer has no sphere, revolve or tessellated body. For the canopy the candidates are an
`IfcRevolvedAreaSolid` of a polygonal half-ellipse and an `IfcTriangulatedFaceSet`. An `IfcSphere`
is round, so an ellipsoid needs a non-uniform mapped item, which viewers support unevenly, so it is
out. The trunk is an extruded `IfcCircleProfileDef`, which web-ifc meshes as a polygon, the same
problem the downpipe's hollow circle had, so it needs the same allowance (`hollowCircleMeshed`).

The round trip sees one volume per `Tag`, the trunk's and the canopy's summed, so one expected
volume and one `meshed` allowance cover both bodies. The first task measures how web-ifc and
IfcOpenShell mesh each body against `VOLUME_TOLERANCE` (1e-3, built for box triangulation) before
anything else is built, and records here which canopy body wins (a faceted body whose volume the
geometry module computes exactly from the same facets, or a tolerance) and the allowance. Whichever
wins, the plan and viewer take their numbers from the geometry module.

### 6. The plan: a filled trunk and a dashed canopy

The canopy is overhead, so it is never cut by the plan's cut plane, and the plan draws overhead
things dashed (uncut openings, roof windows). Always dashed and unfilled means a lawn, a path or
the house under a canopy stays visible. The trunk is a small filled circle because it is the one
part on the ground. The plan colour is a green clear of wall, room and paper, so the
plan-versus-3D comparison skips it (a tree is exempt on purpose: its canopy is overhead in 3D and a
plan symbol in 2D, so the two views cannot be compared pixel for pixel).

The canopy follows the convention furnishings, railings and drainage use, `widens, with its flag`
in `PLAN_COLLECTIONS`: the plan sheet widens to hold an outlying canopy through a `trees` flag on
`makeView`, and the viewer's overlay keeps the extent of the rest. A wall-less garden is not at
risk, since its grass slab already sets the extent; the flag is for a canopy that overhangs the
edge.

### 7. Colours

Two `STYLES` entries, `bark` (brown) and `foliage` (green). Both trip the viewer's nearest-match
against the table, so each must be clear of every other entry. `foliage` is the risky one: the
stair green and the grass and soil slab colours are the nearest, and a foliage that matched a
stair would be recoloured as a stair. A test checks the distances.

Each new `STYLES` entry also needs a fill in `FILLS` in
`src/frontend/scene/effects/blueprint-palette.ts`, which is typed over every material kind. PR #227
(ELM-68) adds a second palette of the same shape, `measured-palette.ts`. Whichever of that PR and
this change merges second adds `bark` and `foliage` there; the task list says so.

### 8. Checks

The schema rejects a length that is not positive (`PositiveMmSchema`), so the checks hold only the
rules between fields: `trunkHeight < height` (the canopy has height) and
`trunkDiameter <= canopyDiameter` (the trunk does not poke out of the canopy). Nothing about
position: a canopy may overhang a wall or the neighbour's fence, and the schema cannot say where
the ground is, so a tree "in" a wall is a modelling choice, not an error.

### 9. Fixture, not demo

A new `tests/fixtures/trees.ts` carries every case the tests need (an offset tree, a tall tree, a
tree beside a wall, a tree on a wall-less storey) and a line in `tests/fixtures/every-kind.ts`.
The example cottage and Elmstead gain nothing, so no snapshot changes. Elmstead's trees go in a
follow-up when someone gives positions.

### 10. A tree is not part of the storey's fabric: ground status and the section plane

A tree counts for the camera, the ground's plan extent and its shadow reach, but not for a storey's
ground status or its section plane. `storeyTopMm` takes the same kind of option downpipes use
(`{ downpipes: false }`), extended to leave trees out, and `groundStatus` and `storeySectionTop` pass
it; `buildingTopMm` and the framing do not.

- **Ground status.** `AboveGround` describes the storey: whether its floor and walls are above the
  ground. A 7 m tree on a sunken garden does not make the garden "partly above ground", and it
  would turn Elmstead's garden from `FALSE` to `UNKNOWN`.
- **Section plane.** The plane must clear what the storey draws. A tree's top would lift the garden's
  plane clear of the floors above it, leaving them drawn when the garden is chosen, as a downpipe
  would.
- **Shadow reach.** The ground should reach the shadow of the tallest thing on the site, tree
  included, so `buildingTopMm` counts trees. The ground's plan extent counts canopies for the same
  reason.

_Alternative:_ give trees `top: "none: ..."` in `STOREY_EXTENTS`. Rejected: framing and the ground's
shadow reach read the same table, so a tall tree would fall out of the frame and cast a shadow
beyond the ground.

### 11. The tables a new kind must fill

The repo's checklist (`docs/development.md`, "Adding a new element type") lists them, and the tasks
follow it: `STOREY_KINDS`, `IdNode`, `STOREY_WRITES`, `EXPECTED_VOLUMES`, `IFC_TREATMENT`,
`CHECKS_BY_COLLECTION`, `PLAN_COLLECTIONS`, `STOREY_EXTENTS`, `ROOF_PARTS`, `STYLES`, the plan
colour table `C`, and `FILLS` in the blueprint palette. Viewer bounds need no code of their own:
framing reads `STOREY_EXTENTS`, so editing `storeyTop`, `shownPlanExtent` or `shownHeightRange` would
only make them disagree with the ground.

## Risks / Trade-offs

- [The trunk's and canopy's volumes are only as exact as their meshing] → Task 1.1 measures both
  first; the geometry module documents the allowance, and the round-trip tests cover a wrong canopy
  and a wrong trunk.
- [An ellipsoid is a poor model of most real trees] → The schema is explicit that a canopy is an
  ellipsoid, and a later `form` field can add cones; the four lengths still hold.
- [Foliage green near stair green or the grass slab] → The colour-distance test in task 3.1.
- [Another PR adds a per-kind table before this one merges] → PR #227 adds `measured-palette.ts`;
  the second to merge adds the `bark` and `foliage` entries, and typecheck fails until it does.
- [A tree changes `AboveGround` or the section plane] → Decision 10 leaves trees out of both, with
  tests on a sunken garden with a tall tree.
- [A tall tree changes the framing and the sun shadows of models that use it] → Only models that
  have trees can change; the fixture shows it.
- [Containment in the storey means a tree vanishes with its storey] → That is what a viewer user
  expects of the garden storey, and is stated in the viewer spec.

## Open Questions

- Should the tree's `name` be the place a species goes (`Oak`), or should a later change add a
  property set? This change writes only the name.
