# Design

## Context

See [proposal.md](proposal.md) — Why. The pieces this design builds on:

- **Roofs** (ELM-31) give each plane a frame (`planeFrame` in `src/shared/geometry/roof.ts`): origin
  on the eaves line's start at `eavesHeight`, X along the eaves, Y up the slope (a true slope length),
  Z the upward normal. `profileOutline`, `topProfileOutline`, `framePoint`, `topAt` and
  `extrusionDirection` map between the frame, the storey and the plane's body.
- **Roof windows** (ELM-32) cut a rectangle in the plane's frame with `roofOpening()` in the writer:
  an `IfcOpeningElement` placed at (`offsetAlongEaves`, `offsetUpSlope`, −10), extruded along the
  plane's normal by `thickness + 20`, voiding the plane's `IfcSlab`. The opening is reusable with no
  filling, which is the dormer's hole.
- **Walls** always start at the storey floor: `height` or a top `profile`, no base. A dormer's front
  wall runs from the storey floor, but its eave comes from the roof plane; its cheeks and back wall
  start on the plane's top surface. A dormer is one derived element, so its parts cannot be ordinary
  `Wall` values.
- **Plans** cut at 1200 mm and draw no roofs or roof windows. **Viewer** units are storey or
  `roof:<storey>`; a roof window and its plane belong to the roof unit, and a dormer goes with its
  roof. Scene items are matched to
  model ids by IFC `Tag`. **Diff** status is keyed by model id, and a roof's status is propagated to
  its planes because the `IfcRoof` has no body.

Elmstead's attic front and rear slopes are about 35.3° with a 200 mm thickness; the front slope
starts 700 mm behind the front edge, above a 700 mm parapet.

## Goals / Non-Goals

**Goals:**

- One `dormer` model element, with every part derived from it by one shared geometry module, so the
  IFC, the checks, the round-trip and the viewer cannot disagree.
- Reuse the roof-plane frame, the roof opening, the window division and the existing colours.
- Models without dormers stay byte-identical.

**Non-Goals:**

- A dormer floor or an extension of the attic slab into the dormer.
- Booleans. The parts are planar prisms; a derived back wall closes the dormer at the back.
- Dormer roofs that die into the host roof along a mitred intersection. The dormer roof stands
  above the host roof at the back and the back wall fills the space down to it. A roof that dies
  into the host roof would need a non-rectangular host opening and clipping, both out of scope.
- A fully detailed dormer plan (its cheeks, back wall, roof lines and dimensions).
- Dormers on hips, ridges or two planes; windows in the gable triangle; dormer overhangs or fascia.

## Decisions

### 1. A compound element with derived parts

A new `dormers` storey collection holds one `Dormer` value. The value names its host plane, its
place on that plane and its sizes; the front wall, two cheeks, back wall, dormer roof, window and
host-plane opening are derived.

_Alternatives considered:_

- **Extend `Wall` with a base and add a roof-plane void, then author the parts.** This keeps the
  vocabulary smaller, but a `Wall` base is not enough: the cheeks have a sloping bottom as well as
  a sloping top, and the front wall's top is a gable. Every consumer of walls would need to handle
  a wall that does not start at the floor, and the author would align four walls, a roof, a hole
  and a window by hand. The dormer is one element in a plan, one revision edit and one diff entry,
  so it is one value.
- **A `dormerWindow` opening kind.** An opening names the window, not the structure, and cannot
  carry the cheeks' and roof's form. It would also make the window, not the dormer, the element
  that revisions add.

### 2. Placed in the host plane's frame, measured to the top surface

`offsetAlongEaves`, `offsetUpSlope`, `width` and `depth` follow the roof window's convention, so a
model author measures on the slope and a catalogue size is not converted. `offsetUpSlope` is the
front wall's **outer face on the plane's top surface**: the frame point is
`framePoint(plane, x, offsetUpSlope, thickness)`, so the vertical front wall lines up with the top
edge of the opening. `width` is the outside width, `depth` is the opening's depth measured on the
slope from the front face to the back face, and `frontHeight` is the front eave's height above the
host top surface at the front face.

The opening in the plane is the frame rectangle

```
x ∈ [offsetAlongEaves, offsetAlongEaves + width]
y ∈ [offsetUpSlope, offsetUpSlope + depth]
```

and is written by `roofOpening()` unchanged.

`wallThickness` is a horizontal plan thickness, as a wall's is. The front and back walls therefore
each occupy `wallThickness / cos(hostPitch)` of the frame's Y, and the cheeks occupy bands of
`wallThickness` in X at each side. `roofThickness` is square to the dormer roof's slope.

_Derived heights, with `p` the host pitch, `t` the host thickness, `q` the dormer roof's pitch, and
`b = offsetUpSlope`:_

- front wall eaves datum `h0 = eavesHeight + b·sin p + t·cos p` (the top-surface point at the front
  face); the front wall itself runs from the storey floor;
- front eave `hEave = h0 + frontHeight`;
- gabled ridge `hRidge = hEave + (width / 2)·tan q`;
- shed back eave `hBack = hEave + (depth·cos p)·tan q`;
- host top at the back `hHostBack = eavesHeight + (b + depth)·sin p + t·cos p`.

`h0` is the height of `framePoint(plane, x, b, thickness)`, not `topAt()` at the underside's plan
point, which is `t·sin p·tan p` higher. All are relative to the storey floor, like roof-plane
heights, and none is stored.

### 3. One geometry module: `src/shared/geometry/dormer.ts`

The checks, writer, round-trip and viewer all call it. It exports:

- `dormerOpeningRect(d)`: the `FrameRect` for the host opening and the overlap checks.
- `dormerHeights(d, plane)`: `h0`, `hEave`, `hRidge` or `hBack`, and `hHostBack`.
- `dormerFrontWall(d, plane)`: the front wall's closed elevation in its own (along-front, up)
  frame, and the wall's placement on the host plane. The elevation is a rectangle up to `hEave`,
  plus the gable triangle for a gabled roof. For a shed roof the wall's top is level at `hEave`;
  the roof underside rises behind it, so the small wedge above the wall is inside the dormer.
- `dormerCheeks(d, plane)`: the two cheeks' closed elevations in (up-slope, up) frames, with their
  bottoms on the host top surface and their tops on the dormer roof.
- `dormerBackWall(d, plane)`: the back wall at `offsetUpSlope + depth`, a vertical wall whose base
  is the host top surface at the back and whose top is the dormer roof: a rectangle for a shed
  roof, the gable for a gabled one.
- `dormerRoof(d, plane)`: the dormer roof's solid: a gable cross-section prism along Y for a gabled
  roof, and a shed cross-section prism along X for a shed roof. Each is extruded vertically by
  `roofThickness / cos q`, like a main roof plane, so its front and back faces are plumb and its
  top surface is `roofThickness` square to its slope.
- `dormerWindow(d, plane)`: the window's placement and size in the front wall, centred across
  `width − 2·wallThickness`, sill measured from `h0`.
- `dormerPartIds(d)`: `<id>#front`, `<id>#cheek-start`, `<id>#cheek-end`, `<id>#back`,
  `<id>#roof`, `<id>#window`.
- `dormerVolume(d, plane)`: the sum the round-trip expects.
- `dormerTop(d, plane)`: the highest point of the dormer roof's top surface, for the viewer's roof
  framing.

The front wall's eaves datum is horizontal at `h0` and the wall starts at the storey floor; the back
wall's base is horizontal at `hHostBack`; the
cheeks' bases follow the host top surface, which rises with Y. The dormer roof's back face is at
`offsetUpSlope + depth`; the back wall closes the dormer from `hHostBack` up to it, so the host
roof's cut face is never exposed above the dormer. No boolean and no clipping are needed.

### 4. Checks

In `src/backend/checks/model.ts`, beside the roof-window checks:

- **Host**: `roofPlaneId` is a plane of a roof on the storey, with the same message as a roof
  window's.
- **Fit**: the opening rectangle inside the plane's profile at the underside, and inside the
  profile moved `thickness·tan(pitch)` up the slope for the top surface. Reuse the rectangle-in-
  polygon test and the face/distance message.
- **Room behind the front wall**: `depth·cos(p) > 2·wallThickness`, so the front and back walls do
  not meet and the cheeks have a length.
- **Back wall**: the lowest edge of the dormer roof at the back — the shed back eave, or the
  gabled eave — at or above `hHostBack`. Below it the back wall would have negative height.
- **Window fit**: `window.width ≤ width − 2·wallThickness` and `sillHeight + height ≤ frontHeight`.
  The existing component and glass-room checks handle the design.
- **Overlap**: dormers and roof windows on one plane share no area in the frame; an overlap is
  reported against both.

The id walk gains a `dormer` node; the derived part ids are deliberately not nodes, so they cannot
be edited, revised or constrained, and their `#` cannot collide with an `IdSchema` id.

### 5. IFC

Writing order in the storey loop, after the roofs and their windows:

1. `roofPlane()` already returns the plane's entity and placement; keep them in the `planes` map.
2. For each dormer, call `roofOpening()` with the dormer's rectangle and id, and fill nothing.
3. Write an `IfcBuildingElementProxy` (`USERDEFINED`, `Tag` the dormer id, no representation),
   contained in the storey.
4. Write the parts and one `IfcRelAggregates` from the proxy:
   - front wall: `IfcWall` from the closed elevation, extruded across `wallThickness`, placed on
     the host plane's top surface; an `IfcOpeningElement` voids it and an `IfcWindow` `WINDOW`
     fills it, built from `windowDivision` as a wall window's;
   - two cheeks: `IfcWall`s from their closed elevations, extruded inward by `wallThickness`;
   - back wall: an `IfcWall` from its closed elevation, extruded inward by `wallThickness`;
   - dormer roof: `IfcSlab` `ROOF` from `dormerRoof`.
5. Every part carries the dormer's `Tag`, so the viewer and the diff see one element. GlobalIds
   use the derived keys (`<id>#front`, `<id>#cheek-start`, `<id>#cheek-end`, `<id>#back`,
   `<id>#roof`, `<id>#window`, `<id>#window#opening`, `<id>#window#voids`, `<id>#window#fills`,
   `<id>#opening`, `<id>#voids`, `<id>#aggregates`).
6. The window component instance joins `this.instances`, and `usedInWalls` as a wall window does,
   so an `IfcWindowType` shared with roof windows is `WINDOW`, not `SKYLIGHT`.

The parts reuse the existing `wall`, `roof`, `glazing` and `frame` styles; no new colour. The
opening in the front wall and the opening in the host plane have no `Tag`, as a wall opening and a
roof window's opening do.

_Alternative: write the front wall by synthesising a `Wall` and calling `wall()` and `opening()`._
Rejected: the front wall is one part of a compound dormer with a gable top, not a `Wall` value.

### 6. Round-trip

`ifcGeometry()` currently overwrites a Tag's entry when a model repeats it. Change it to
**accumulate** per Tag: sum `volume` and `triangles`, and when more than one part shares a Tag set
`ifcType` to `COMPOUND` and count `parts`. Every existing element has one Tag and one mesh, so its
entry is unchanged; the dormer's parts then add up. Entity-type assertions for a dormer's parts go
through the IFC lines, not this map.

The expectations:

- each host plane loses `width × depth × thickness` per dormer, in addition to its roof windows;
- the dormer's Tag is expected to have `dormerVolume(d, plane)`: the front wall after its window's
  cut, the back wall, both cheeks, the dormer roof, and the window's panes, frame and bars. The
  parts do not overlap, so nothing is counted twice.

_Alternative: give each part its own Tag and check each part._ That is more checks and more special
cases in the viewer, and it breaks the rule that one model element is one Tag. The dormer is one
element.

### 7. Viewer and diff

- The parts share the dormer's `Tag`, so `storeyIndex` maps them to the dormer's storey and
  `unitIndex` maps the dormer id to `roof:<storey>` once `roofPartIds` includes dormers. On the
  storey's own notch the dormer is hidden; the plan floor layer shows its indication.
- `statusById` already keys by model id; every part picks up the dormer's status. A removed
  dormer's parts are ghosts for the same reason.
- `flyToChange` already frames every item whose Tag is the id, and `withRoof` asks `roofPartIds`;
  including dormers makes the Roof notch, framing and fly-to work.
- `roofTop` includes `dormerTop`, so the front view on the Roof notch does not cut off a tall
  dormer. `dormerTop` is the top of the roof slab, thickness included. `computeShownBox` leaves
  dormers out: they sit within the host plane's outline, and are not independent plan geometry.
- The diff rule: a dormer is changed when the roof holding its plane is changed, as a roof window
  is, and when its window component changes.

### 8. Plan and constraints

The plan renderer draws each dormer's opening, front wall and window as an indication, and
`makeView` leaves them out of the extent, so a dormer never widens the drawing. The viewer's plan
floor layer draws the same indication on the storey's own notch, where the dormer and its roof are
hidden. The cheeks, back wall, dormer roof and dimensions are not drawn in plan.

Constraints keep accepting only `door` and `window` opening points. A `dormer` node gets the same
explicit failure a `roof window` node gets: "… dormers are not constraint points yet".

### Treatment sheet

| Aspect           | Decision                                                                                                                                                                                                                                                 |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shape            | `{ id, name?, roofPlaneId, offsetAlongEaves, offsetUpSlope, width, depth, frontHeight, wallThickness, roofThickness, roof: { kind: "shed" \| "gabled", pitch }, window: { width, height, sillHeight, componentId? } }` in `storey.dormers`               |
| IFC              | `IfcBuildingElementProxy` (`USERDEFINED`) containing an `IfcWall` front wall with an `IfcWindow` `WINDOW`, two `IfcWall` cheeks, an `IfcWall` back wall and an `IfcSlab` `ROOF` dormer roof; an `IfcOpeningElement` voids the host plane with no filling |
| Plan             | Drawn as an indication: the opening, front wall and window; no extent change                                                                                                                                                                             |
| Viewer           | Belongs to `roof:<storey>`; walls, roof, glazing and frame colours; the attic floor shows its indication; its top counts towards roof framing                                                                                                            |
| Checks           | Host plane on the storey; opening fits both faces; room behind the front wall for the back wall; the dormer roof's lowest back edge at or above the host roof; window fits the front wall; no overlap with dormers or roof windows                       |
| Colour           | None new: `wall`, `roof`, `glazing` and `frame`                                                                                                                                                                                                          |
| Revisions / diff | A new `dormer` kind in the element-kind table; changed with its host roof or its window component                                                                                                                                                        |
| Plan-versus-3D   | Unaffected: the comparison skips pitched-wall storeys, and the dormer's plan indication is on the storey plan                                                                                                                                            |

## Risks / Trade-offs

- **The top-surface offset is easy to get backwards.** `offsetUpSlope` is measured to the front
  wall at the plane's top surface, not the underside. The base height is
  `eavesHeight + b·sin p + t·cos p`, not `t / cos p` (which is `topAt()` at the underside's plan
  point) and not the underside height. → A test on a 45° plane with a non-zero thickness, asserting
  the base is `t·cos p` above the underside point and `t·sin p·tan p` below the `t / cos p` value.
- **The front wall's thickness is a plan thickness but the frame's Y is a slope length.** →
  `wallThickness / cos(p)` in the frame, with a test that a 100 mm wall in a 45° plane is 141 mm up
  the slope.
- **The back wall is a simplification.** The dormer roof stands above the host roof at the back,
  and a derived back wall closes the space down to the host top. A classic dormer whose roof dies
  into the host roof is out of scope; it would need a non-rectangular opening and clipping. → Say
  so in the docs, and show the back wall in the example cottage's 3D views.
- **The shed front wall's top is level at `hEave`.** The roof underside rises behind it, leaving a
  small internal wedge above the wall. → `dormerVolume` counts the wall and the roof separately;
  the test asserts the sum, not a single wall-and-roof solid.
- **Accumulating by Tag changes a shared helper.** → Every existing element has one Tag; add a test
  that two elements still report their own volumes, and one that a dormer's parts add up with
  `ifcType` `COMPOUND`.
- **Shared Tags could confuse a strict IFC consumer.** `Tag` is not required to be unique in IFC4,
  and the parts are one aggregate. → Keep the proxy's and parts' `Name`s distinct, and document it.
- **The attic's front slope is set back behind a parapet.** A dormer there is the owner's decision
  later. → This change places no Elmstead dormer; the example cottage's attic proves the capability.
- **The spec's _Fixed set of element types_ scenario used `dormers` as its unsupported-field
  example.** That text is now wrong. → The delta changes the example to `chimneys` in the same
  requirement it edits.

## Migration Plan

No migration. `dormers` is a new optional collection; existing models validate and produce
byte-identical output. Regenerate `schema/building.schema.json`, not hand-edit it.
