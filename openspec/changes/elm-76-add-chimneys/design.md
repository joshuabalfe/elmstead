# Design

## Context

See [proposal.md](proposal.md) for why. The parts this builds on:

- **Element kinds.** `StoreySchema` in `src/shared/schema/schema.ts` lists the storey collections;
  `STOREY_KINDS` in `src/shared/schema/kinds.ts` drives the id walk, revisions and the diff, and
  its type fails if a collection is missing. `src/shared/schema/ids.ts` holds the only enumeration
  of node kinds. `docs/development.md#adding-a-new-element-type` lists every stage that reads the
  table, and each fails typecheck until it decides what to do with a new kind.
- **Wall geometry.** `Wall` is a run (`start`→`end`), a `thickness`, a `justification` that says
  which side of the line the body sits on, and a top. `faceOffsets` and `wallSegmentFootprint` in
  `src/shared/geometry/wall.ts` turn that into a plan footprint.
- **Vertical extents.** `Downpipe` stores `bottom` and `top` relative to its storey floor, either
  of which may lie outside the storey, so one element can span several storeys. The checks, writer,
  round-trip, plan and framing all derive from those two numbers.
- **Prismatic bodies.** The writer's `rectangle`, `body` and `placement` helpers build a rectangular
  `IfcExtrudedAreaSolid` in a placement whose X axis can follow a run; walls, sills and door leaves
  use them.
- **Elmstead.** The exposed end wall is plan south, y = 0, 450 mm thick, with its outside face on
  y = 0 and inside face on y = 450. The two living/dining chimney breasts share the run
  x = 1150→3950 and project to y = 600 (`breastFaceY`). The attic floor is 6000 absolute; the ridge
  underside is 3700 above it and the ridge top about 3960. The attic rooms' outlines run to the end
  wall's inside face at y = 450.

## Goals / Non-Goals

**Goals:**

- A `chimney` type that is correct as `IfcChimney`, in the plan and in the viewer, with one shared
  geometry module all three read.
- A stack on Elmstead that continues the breast line, passes through the front roof plane and
  finishes above the ridge, with a projecting cap and four pots, with dimensions marked provisional.
- Models without chimneys stay byte-identical.

**Non-Goals:**

- Corbels, plinths, flaunching, flues and fireplace openings. A cap and its pots are plain solids,
  not masonry details.
- `IfcChimneyType`, a `PredefinedType`, or any data property set.
- A roof-penetration field or a hole cut in a roof plane. The stack intersects the roof's body; the
  roof is not voided.
- A check that a chimney sits in a wall, passes through a roof, or stays out of rooms. A stack may
  be internal or external and its heights are explicit, as gutters' and beams' are.
- Recording Elmstead's provisional sizes as constraints; the owner has not measured them.

## Decisions

### 1. A new type, not a wall or slab

A wall is the nearest existing type, but it would export as `IfcWall` and draw the wall treatment,
so an IFC tool could not list the chimney as a chimney and the drawing would read it as a wall. A
slab would export as `IfcSlab` and be discarded in plan style. A dormer-style
`IfcBuildingElementProxy` would hold the shape but lose the class. IFC4 has `IfcChimney`, so the
schema keeps a type it can map to.

### 2. Shape: a wall's footprint with a downpipe's vertical extents

A chimney stores `start` and `end` (its plan run), a positive `thickness` across that run,
`justification` (`centre`, `left` or `right`), and `bottom` and `top` relative to the storey floor.
It may also store a `cap` (`projection`, `thickness`) and `pots` (`count`, `diameter`, `height`).
The footprint is the run by `thickness` on the justified side; the body is that footprint extruded
from `bottom` to `top`, less the cap.

- **Why a run and a thickness, not `at` plus `width` and `depth`.** The stack is the end wall's
  thickness, and a breast above it is already a run with a thickness. Its faces sit a few
  millimetres inside the end wall's, so the stack never stands proud of the wall and no face is
  coplanar with one of the wall's; `thickness` is `endT` less that inset on each side, and
  `justification: "left"` puts the body inside the building. A centred box would re-derive both
  faces by hand and could drift.
- **Why `bottom` and `top`.** A wall's single `height` cannot cross storeys. A chimney's flue
  starts below the storey it is drawn on and finishes above the roof; `Downpipe` already models
  that pair.
- **Why `justification` is required.** It is how the rest of the schema says which side of a line a
  body sits on, and it makes the footprint unambiguous without a stored outline.
- **Why `cap` and `pots`, not a second element.** A crown and its pots are what make a stack read as
  a chimney rather than a cut-off column, and they are the same masonry in the same place. Storing
  them on the chimney keeps one element, one `IfcChimney`, one id and one colour. Their shapes are
  the smallest that read: a slab proud on every side and plain cylinders. A separate element would
  need its own kind and a second entity for something that is never modelled apart from the stack.
- **Why `top` is the cap's upper face.** `top` stays "the top of the masonry", whatever else is on
  it, so the checks, the round-trip and every existing reader keep their meaning; pots rise above
  `top` and are counted only where a highest point is needed (framing).

_Alternatives considered:_ an `outline` polygon (more general, but every model must repeat the
rectangle's four corners, and the IFC would need an arbitrary profile); a `height` plus
`elevationOffset` (the slab's pattern, but it cannot say "above the roof" as directly as `top`);
a `Wall` with a `material: "chimney"` field (still writes `IfcWall`).

### 3. Geometry: one rectangular prism

`src/shared/geometry/chimney.ts` derives the plan length, footprint, body height, the cap's
outline, the pot centres and the total volume from the stored values, and returns each part as a
`PrismSolid` in one horizontal profile frame (X along the run, Y across it, Z up): the body from
`bottom` to `top` less the cap, the cap from its underside to `top` and `projection` proud on every
side, and the pots as cylinders standing on `top`. The footprint uses the wall's justification
convention: with the run as +X, `left` offsets the body towards +Y, `right` towards −Y and `centre`
half each way. `faceOffsets` and `wallSegmentFootprint` in `wall.ts` only read `start`, `end`,
`thickness` and `justification`, so widen their parameter types to that shape and let the chimney
use them rather than duplicating the maths.

The writer puts the body, the cap and the pots in the same `IfcShapeRepresentation`, each an
`IfcExtrudedAreaSolid` at its own height in the one placement, as the terrain and winder stairs do.
The pot cylinders are meshed by web-ifc as fixed 40-triangle polygons at a measured 0.94650 of the
analytic area — not the regular-polygon formula a hollow downpipe takes — so the round-trip scales
their volume by that measured ratio and fails a pot mesh of any other triangle count.

### 4. IFC mapping

A chimney is one `IfcChimney`, contained in its storey, with `Tag` its id and `Name` its name or id,
carrying the `chimney` style on every one of its solids. `IfcChimney` is an `IfcBuildingElement` in
IFC4. web-ifc 0.0.80 exposes `IFC4.IfcChimney` with `IfcChimneyTypeEnum`
`USERDEFINED`/`NOTDEFINED`, and IfcOpenShell 0.9.0.post1 validates IFC4, so no dependency change is
needed. The writer passes `NOTDEFINED`; the enum has no other neutral value, and `USERDEFINED` would
require an `ObjectType`.

### 5. Colours

- **IFC:** `STYLES.chimney = { rgb: [0.57, 0.36, 0.32], transparency: 0 }` — a muted brick, clear of
  every other entry (the nearest are `door` and `soil`, each about 0.09 away in RGB, well over the
  0.02 rule). The viewer's `styleOf` therefore recognises it and plan style leaves it alone.
- **Plan:** `C.chimney = "#915c52"` (the same colour), clear of wall, room and paper so the
  plan-versus-3D comparison skips it, and clear of the structural (`#61402a`), drainage (`#26808c`)
  and railing (`#4a515a`) colours.

### 6. Plan

Chimneys draw after walls and openings and before furnishings, one SVG group each with
`class="chimney"` and `data-id`. The footprint is solid when any part is at or below the 1200 mm
cut and dashed when wholly above it, the rule beams, trusses and drainage use. The footprint is the
masonry body's: the cap and the pots are above the cut in any real stack, so the plan neither draws
their outlines nor widens for them. The footprint counts towards the sheet's extent through the
same option that structure uses, so `renderPlan` widens and the viewer's floor overlay does not.

The viewer's plan overlay does not draw chimneys; the 3D body is what shows them. Their pixels
classify as neither wall, room nor paper, so the plan-versus-3D comparison ignores them — a stated
decision, not an oversight.

### 7. Viewer

The `chimney` colour is recognised in 3D and plan style with no special recolour. Adding a
`STYLES` key makes the blueprint and measured palettes require a matching fill entry and a unique
fill colour, so both gain one. A chimney belongs to its storey's unit; hiding the storey hides it,
and Diff mode gives it its own status. Its `STOREY_EXTENTS` row adds its widest plan outline — the
cap's, when it projects — its pots' top and its `bottom`, so a stack reaching below the floor or
above the walls is framed correctly and one outside the walls widens the shown bounds.

The storey section plane needs one change. It clips everything above the highest shown unit, and a
storey's section top deliberately leaves storey-spanning elements out so a pipe or stack cannot
lift the plane clear of the floors above. On the topmost storey there is nothing above to hide, so
its section top now counts them: otherwise a stack on the attic storey was cut off level with the
roof and its cap and pots never showed.

### 8. Checks

A chimney is an ERROR when its run is 0 mm, its `top` is not above its `bottom`, its cap is as deep
as the stack (leaving no body below it), or its pots do not fit along its run. Nothing else is
required: a stack may be internal or external, may or may not pass through a roof, and its heights
are explicit. A roof-penetration check would encode one building's arrangement in the pipeline, and
a "stays out of rooms" rule would reject a valid internal stack. Elmstead's stack is placed to pass
through the front roof plane by its numbers, and the fixture's tests show that arrangement.

### 9. Revisions and the diff

The element-kind table walks a chimney as one element of kind `chimney`, so revisions can add,
replace and remove one and the diff compares it as an element with no new logic. Tests cover it.

### 10. Elmstead's stack

`models/elmstead/attic/chimney.ts` exports one chimney and the attic storey adds it to `chimneys`:

- run `(3912, 5)`→`(5112, 5)`, 1200 mm wide, centred on the gable's apex, whose ridge is at
  `atticRidgeX` (4512), so the stack reads in line with the gable. Its front edge reaches the rear
  end of the 1150→3950 breast run, where the flues rise;
- `thickness: 440`, `justification: "left"`, so it runs from 5 mm inside the end wall's outside
  face (y = 5) to 5 mm inside its inner face (y = 445): the wall's 450 less an inset each side,
  kept so the stack never stands proud of the wall and no face is coplanar with the wall's, which
  would z-fight;
- `bottom: mm(-200)`, meeting the first-floor breast's top at the attic slab's soffit (5800
  absolute), so the stack passes through the attic slab and both roof planes;
- `top: mm(4460)`, 500 mm above the ridge's top surface (about 3960 above the attic floor), with
  the four 300 mm pots reaching 800 mm above it, so the stack reads as a stack without towering
  over the roof;
- `cap: { projection: mm(75), thickness: mm(150) }`, a crown proud on every side;
- `pots: { count: 4, diameter: mm(250), height: mm(300) }`, four pots rising from the cap.

Every number is provisional: the photo gives proportions, not measurements, and the comment says
so, as `attic/roof.ts` already does for the pitch and thickness. The stack stays inside the end
wall's thickness, so it protrudes into neither the rooms nor the pavement, and the attic rooms'
traced outlines still stop at the end wall's inside face (y = 450). An attic breast, if the rooms
show one, is a separate model change; this change does not alter any room.

### 11. Tests and fixtures

- `tests/fixtures/chimney.ts`: a small model with a ground storey and an upper storey carrying a
  chimney that starts below its floor and finishes above its walls, with left, right and centre
  justifications across two cases where the footprint differs, plus invalid cases for the checks.
- `tests/fixtures/every-kind.ts` gains a chimney, so `tests/every-kind.test.ts` and the stage tables
  cover the new kind.
- `tests/chimney.test.ts` covers the geometry, checks, `IfcChimney` entity and GlobalId, round-trip
  volume, plan group and colour, and viewer framing/presentation. Schema, ids, revise, diff, render
  snapshot and viewer-presentation tests gain the cases their existing tables demand.
- The example cottage is not changed. Elmstead is the real model that gains the element, so only
  Elmstead's plan and IFC output change.

## Risks / Trade-offs

- **`IfcChimney` support in the IFC stack.** → Verified before planning: web-ifc 0.0.80 exposes
  `IFC4.IfcChimney` and IfcOpenShell 0.9.0.post1 validates IFC4. The fixture build still proves the
  entity is written and re-read.
- **Provisional Elmstead sizes.** → The comment marks them provisional and the owner has not
  measured them; when they are measured, they become constraints with a `note` and the stack is
  adjusted.
- **The stack's inner 150 mm overlaps the attic rooms' outlines.** → It is the breast line, and the
  model has no attic breast. Documented here and in the model; adding the breast is a separate
  change. No check forbids room overlap.
- **The plan-versus-3D comparison ignores the chimney.** → Its colour is deliberately clear of
  wall, room and paper. The plan tests check the group, the footprint and the colour directly
  instead.
- **One element spanning storeys lives on one storey.** → Hiding the attic hides the stack, as
  hiding a storey hides a downpipe that leaves it. Documented for authors.
- **A chimney whose `top` is below `bottom` is only caught by the checks.** → As with a downpipe,
  the schema cannot express the comparison; the check is an ERROR and the build gates on it.
