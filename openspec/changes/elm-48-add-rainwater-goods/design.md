# Design

## Context

See [proposal.md](proposal.md) for why. The parts this builds on:

- **Element kinds.** `StoreySchema` in `src/shared/schema/schema.ts` lists the storey collections;
  `STOREY_KINDS` in `src/shared/schema/kinds.ts` drives the id walk, revisions and the diff, and its
  type fails if a collection is missing. The id walk in `src/shared/schema/ids.ts` is the only
  enumeration of node kinds.
- **Openings.** `DoorSchema` already has `doorway: true` ("the opening only, with no door leaf,
  frame or swing") and every wall opening has a `sillHeight`. A doorway is written as an
  `IfcOpeningElement` + `IfcRelVoidsElement` with no `IfcDoor`, and the model checks already fit an
  opening inside its wall. Only the `doorway()` helper fixes `sillHeight` at 0, so a raised,
  unfilled hole is expressible today by writing the object, but not through the helper. The plan
  draws a doorway as a gap only where the 1200 mm cut meets it (`isCut`); an opening the cut misses
  (a fanlight, or a raised hole) is drawn as a dashed outline over the wall (`drawUncut`).
- **Prismatic geometry.** `PrismSolid` (the dormer, beam and truss share it) is a closed profile
  with an origin and an orthonormal X/Y/Z frame, extruded along Z. The writer turns it into an
  `IfcLocalPlacement` plus an `IfcExtrudedAreaSolid`. A gutter is such a prism. A downpipe's circle
  is not a polygon profile, so it needs an `IfcCircleHollowProfileDef` body (decision 3).
- **Precedent.** Beams and trusses (ELM-43) are the nearest example: new storey arrays, one
  shared-geometry module per type, a new style, a round-trip volume, a plan group per element and
  framing in the viewer. The railing is the precedent for a thing with a start, an end and a base
  height at each end.
- **IFC.** `IfcPipeSegment` `GUTTER` and `RIGIDSEGMENT` are in the IFC4 schema; they are
  `IfcDistributionFlowElement`s, not building elements, but they are contained in a storey the same
  way with `IfcRelContainedInSpatialStructure`. The writer writes no distribution element today.
- **Elmstead.** The attic front wall is a 700 mm parapet, and the front roof plane meets its back
  about 320 mm up, which is where the gutter sits. This change adds nothing to Elmstead.

## Goals / Non-Goals

**Goals:**

- A `gutter` type for a straight open rectangular channel with a fall, and a `downpipe` type for a
  vertical round tube, each correct in the IFC, plan and viewer.
- A way to say that a gutter and a downpipe both go through one wall hole, with the checks catching
  a hole that has moved away from them.
- Every dimension derived from the stored values in one shared geometry module per type, so the
  checks, writer, round-trip, plan and viewer cannot disagree.
- Models without gutters or downpipes stay byte-identical.

**Non-Goals:**

- Fittings (bends, offsets, hoppers, shoes), non-vertical downpipes, branches, gutters that join,
  and gutter sections other than a rectangular channel.
- `IfcDistributionPort`, `IfcRelConnectsPorts` and an `IfcDistributionSystem`. A later change can
  group the elements into a `RAINWATER` system; the `outletId` link is the connection until then.
- Checking a gutter against a parapet or roof plane. Heights are explicit, as for beams.
- Changing Elmstead's model or recording constraints for it. The example cottage gets demo eaves
  gutters and downpipes only.
- Flow, capacity or rainfall calculation.

## Decisions

### 1. Why new types, and why two

Neither fits an existing one. A wall is a solid vertical extrusion drawn with the wall treatment, and
exports as `IfcWall`. A beam is a solid rectangular `IfcBeam`; a gutter is a hollow open channel
with a fall that would be a solid bar in the IFC, and an `IfcBeam` in an IFC tool is structure, not
drainage. A railing is `IfcRailing`. A furnishing is `IfcFurniture` or `IfcSanitaryTerminal`. A dormer-style
`IfcBuildingElementProxy` would hold any shape, but it loses the class, so an IFC tool cannot list
the gutters and downpipes as such, which is the point of modelling them. The hole needs no new type
(decision 4).

A gutter and a downpipe are separate types because they differ in shape (open channel with a fall,
against a vertical tube), in IFC (`GUTTER`, `RIGIDSEGMENT`), and in what a revision changes. One
`pipe` type with a section field would carry fields that do not apply to the other, which is how
the schema grows unchecked.

### 2. Gutter geometry: a channel with a fall

A gutter stores plan `start` and `end` points, `startBase` and `endBase` (the outside underside's
height at each end, relative to the storey floor), an outside `width` and `depth`, and a wall
`thickness`. It drains to `end`, so `endBase ≤ startBase`: a level gutter is allowed, one that
rises towards its outlet is an error.

For plan run `L`, drop `D = startBase − endBase` and 3D length `S = √(L² + D²)`, the run is the line
from `(start, startBase)` to `(end, endBase)`. The section is square to the run:

- a U: outside `width` by `depth`, with a floor and two sides each `thickness` thick, open at the top;
- centred on the plan run horizontally;
- its area is `width × depth − (width − 2·thickness) × (depth − thickness)`.

The profile is extruded along the run, so the ends are square to the run, not plumb. For a gutter
with a realistic fall (roughly 1:360 to 1:50, so at most about a degree) this differs from a plumb
cut by that angle and does not change the volume, which is `area × S`. The writer
uses the existing `PrismSolid` with the U as the profile and the run as Z.

`depth` is measured square to the run; at the fall above that equals the vertical depth to within
rounding. The model does not distinguish them.

_Alternatives considered:_ a solid bar as a stand-in (wrong volume and wrong picture, and the point
is the channel); a floor and two sides as three parts (three ids to move together; the single U
prism is one element and one volume).

### 3. Downpipe geometry: a vertical hollow tube

A downpipe stores a plan `at` point, `top` and `bottom` heights relative to the storey floor
(either may be above or below the storey; `top > bottom`), an outside `diameter` and a wall
`thickness`. Its length is `top − bottom` and its section is an annulus of outside radius
`diameter / 2` and inside radius `diameter / 2 − thickness`.

The writer gives it an `IfcExtrudedAreaSolid` of an `IfcCircleHollowProfileDef` extruded up from
`bottom`. A polygon would also work, but a circle is exact in the IFC, and an `IfcCircleHollowProfileDef`
is what a pipe is. The round-trip volume cannot be the analytic one: web-ifc meshes the circle as a regular polygon
(measured: 11 sides for a 68 mm pipe, 88 triangles, 5.35 % under the analytic volume, and within
6e-7 of the 11-gon's). The check takes the side count from the mesh (`triangles / 8`: two walls and
two caps, 2 triangles per side each), expects the analytic volume times that polygon's area ratio,
and fails a mesh that is not a whole number of sides. That keeps the 1e-3 tolerance and still catches
a wrong length, diameter or wall.

A downpipe is vertical in this change. A pipe that must offset round a cornice is two downpipes and a
fitting, which is a follow-up.

### 4. The hole is an existing doorway

The outlet is a `door` with `doorway: true` and a `sillHeight` above 0: an `IfcOpeningElement`
voiding the wall with nothing in it, as the model checks and the IFC already handle. No schema
change. The `doorway()` helper takes an optional `sillHeight` so the common case reads clearly, and
a hole stays a doorway in every other way: no component, no swing. A hole the plan cut misses, such
as one in a 700 mm parapet, draws as the existing dashed outline over its wall, and the 3D view
shows the void.

_Alternatives considered:_ a new `hole` opening kind (a new union member through every place that
switches on kind, for no behaviour that `doorway` does not have); a `window` at that height (writes
glass and a frame, which the hole does not have).

### 5. The connection: `outletId`

A gutter's optional `outletId` and a downpipe's optional `outletId` both name a doorway. Opening
ids are unique across the model, so a downpipe on the ground floor can name a hole on the attic.
The elements stay independent: removing or moving one in a revision does not change the others, and
the checks report what no longer lines up.

- **Gutter.** `outletId` must name a doorway on the same storey. The gutter's `end` must lie within
  the opening's span along its wall and within one gutter `width` of the wall's body (measured from
  its two faces, `faceOffsets`, so a left- or right-justified wall is handled; a gutter running along
  a parapet ends beside the wall, not in it), and the opening's sill must lie between the gutter's
  inside floor (`endBase + thickness`) and its top (`endBase + depth`), so the water can leave.
- **Downpipe.** `outletId` must name a doorway on any storey. The pipe's `at` must be within one
  pipe diameter of either face of that wall, clear of the wall body, and within the opening's span. The
  model has no outside face (walls have a left and a right, and "internal" is inferred from rooms), so
  the check does not pick a side. The opening's sill must be
  at or below the pipe's `top` and above its `bottom`, both in absolute elevation (storey elevation
  plus the stored height), so the pipe really carries the water from that hole.

Both are optional: a model can have a free-standing downpipe or an unconnected gutter. When given,
the checks are errors.

_Alternatives considered:_ ports and `IfcRelConnectsPorts` (the correct IFC, but nothing in the
schema models connections yet, and nothing here reads them); matching by coordinate alone (a
downpipe moved by 50 mm silently disconnects, with no id for the message to name); a single
`drains-to` chain gutter → hole → downpipe (the hole is the physical joint, so both link to it).

### 6. IFC mapping

- **Gutter:** one `IfcPipeSegment` (`GUTTER`), contained in its storey, `Tag` and `Name` from the
  model id and name, the prism from decision 2, styled `drainage`.
- **Downpipe:** one `IfcPipeSegment` (`RIGIDSEGMENT`), contained in its storey, the hollow circle
  from decision 3, styled `drainage`.
- **Hole:** unchanged: `IfcOpeningElement` + `IfcRelVoidsElement`, with the doorway's id as its `Tag`.

A new `drainage` entry in `STYLES` and `C` is at least 0.02 in RGB distance from every other
entry, so the viewer's `styleOf` recognises gutters and downpipes and plan style leaves them alone.
The plan colour is also clear of wall, room and paper, so the plan-versus-3D comparison skips them.
The round-trip adds each element's expected volume under its id.

### 7. Plan

Gutters and downpipes draw after walls and openings and before furnishings. Each is one SVG group
with `class="gutter"` or `class="downpipe"` and `data-id` its id, in `C.drainage`:

- a gutter is its plan footprint, a band `width` wide along its run;
- a downpipe is a circle of its outside diameter at `at`;
- each is solid when any part of it is at or below the 1200 mm plan cut, and dashed when it is wholly
  above the cut, the rule beams and trusses use.

Their footprints join `makeView`'s extent through the same `structure`-style option beams use:
`renderPlan` passes it, `renderFloor` and `renderWallTops` do not, so the viewer's plan overlay keeps
its extent. No dimensions or labels beyond the standard `--ids` label.

A gutter inside a 700 mm parapet is below the cut on the attic plan, so it draws solid there, as the
floor and the parapet do. A downpipe draws on its own storey's plan only, even if it reaches other
storeys, and is solid there whenever any part of it is at or below the cut.

### 8. Viewer

Gutters and downpipes belong to their storey's unit. All their IFC parts carry the element's `Tag`,
so `assignItems` places them with the storey and Diff mode gives them the element's status. A
downpipe that reaches below its storey stays in that storey's unit; the guidance for authors is to
put it on the storey it ends on (usually the ground floor), so it shows with its foot.

`storeyTop` adds a downpipe's `top` and a gutter's higher end top. `shownPlanExtent` adds the
footprints. `shownHeightRange` adds those tops and the lowest underside (a downpipe's `bottom` or a
gutter's lower base), so a pipe running below the floor is not cropped. The drainage colour is
recognised in 3D and plan style, the plan overlay does not draw them, and the plan-versus-3D
comparison ignores the colour.

### 9. Checks

- **Gutter:** plan run greater than 0 mm; `endBase ≤ startBase` (ERROR if it rises to its outlet);
  `thickness × 2 < width` and `thickness < depth`; `outletId`, when given, resolves to a doorway on
  this storey and the end and sill line up (decision 5).
- **Downpipe:** `top > bottom`; `thickness × 2 < diameter`; `outletId`, when given, resolves to a
  doorway anywhere in the model and the pipe and sill line up (decision 5).
- **Doorway:** unchanged; a doorway above the floor is already fitted inside its wall and checked
  against its neighbours.

### 10. Tests and fixtures

A committed fixture at `tests/fixtures/rainwater.ts` carries a 700 mm parapet wall on an upper
storey, a gutter along its inner face with a fall, a raised doorway hole, and a downpipe on the
storey below from the hole to the ground. Tests cover the schema, id
walk, revisions and diff, helpers, checks (including a moved hole and a gutter that rises),
geometry volumes, IFC entities, GlobalIds and `PredefinedType`s, round-trip, plan SVG groups and
colours, viewer framing and diff. The fixture builds with `npm run all tests/fixtures/rainwater.ts`
for a visual check; its `out/` files are ignored. The example cottage also gets a gutter along each of its front and rear eaves, each falling to one end with a downpipe to the ground floor, so its plan and IFC output change; every other existing model output stays the same.

## Risks / Trade-offs

- **Square ends on a gutter with a fall.** → The ends are square to the run, so a cut face tilts by
  the fall's angle. This does not change the volume and is invisible at real falls; a fascia-fitted
  gutter would need plumb ends, which this change does not model.
- **Round-trip volume of a circle.** → web-ifc meshes the circle as a polygon, so its volume is
  below `π(R² − r²) × length`. → The check compares against the polygon with the mesh's own side
  count (decision 3). If a web-ifc upgrade changes the tessellation, the check follows it.
- **Explicit heights.** → The author can set a gutter that is not inside a parapet or does not meet
  the roof. → A later change can add a wall or roof reference. Elmstead's gutter will be placed
  against its known parapet and roof plane.
- **A gutter that drains in the wrong direction by a coordinate typo.** → The fall check catches a
  gutter that rises to its outlet, which is the usual slip.
- **No port graph.** → An IFC tool cannot trace the flow gutter → pipe. → `outletId` records the
  connection in the model and the checks; ports are a follow-up that the new types do not preclude.
- **Distribution elements are new to the writer.** → `IfcPipeSegment` support varies in viewers;
  web-ifc writes and re-opens it, and the IfcOpenShell validation in the build runs against it.
- **A downpipe spanning storeys lives on one.** → Hiding that storey hides the whole pipe.
  → Documented; authors put it on the storey it ends on.
