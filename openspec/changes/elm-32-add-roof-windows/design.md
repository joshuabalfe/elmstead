# Design

## Context

ELM-31 gave each roof plane a local frame (`planeFrame` in `src/shared/geometry/roof.ts`): origin
on the eaves line's start at `eavesHeight`, X along the eaves, Y up the slope on the underside, Z
the upward normal. `profileOutline` maps a plane's plan outline into that frame. A plane's body is
the profile extruded along global +Z by `thickness / cos(pitch)`, so its edges are plumb. In local
terms that is the vector (0, t·tan p, t): the top surface is the profile moved `t·tan p` up the
slope.

Openings today are all wall-hosted. `Opening = Door | Window`, both with `wallId`,
`offsetAlongWall` and `sillHeight`, and 19 places read `wallId`. They are in:

- the opening checks;
- the IFC writer's storey loop and the round-trip's wall volumes;
- the plan's wall pieces and opening symbols;
- the diff's host-wall rule;
- constraint opening points;
- the viewer's labels;
- the helpers.

The proposal settles three things with the user:

- roof windows go in `openings`;
- they are measured on the slope;
- the first real use is Williamson Street.

It also sets one constraint: dormers (ELM-33) will need the same hole in a roof plane, but with no
filling.

## Goals / Non-Goals

**Goals:**

- A roof window that is correct in the IFC (cut, filled, typed), checked, round-tripped, and shown
  and hidden with its roof in the viewer.
- Keep the roof-plane hole in its own piece of code, so ELM-33 can cut it for a dormer without a
  filling.
- No wall-hosted code path can receive a roof window without the type checker noticing.

**Non-Goals:**

- Holes in a roof plane that are not rectangles in the plane's frame.
- Roof windows that span two planes or cross a ridge.
- Any change to wall windows' geometry or output.

## Decisions

### 1. A third opening kind, narrowed once

Add `RoofWindowSchema` to the `OpeningSchema` discriminated union, and in `schema.ts` add:

- `type WallOpening = Door | Window`;
- `isWallOpening(o): o is WallOpening`;
- `isRoofWindow(o): o is RoofWindow`.

Every `wallId` reader filters through `isWallOpening` (`storey.openings.filter(isWallOpening)`).
Removing `wallId` from the union's common shape makes typecheck list every one of them, so none is
missed.

_Alternative: a `windows` list on each roof plane._ This would keep a roof window from pointing at
the wrong plane, and it would move with its roof without extra rules. The user chose `openings`:
all glazing then lives in one place, each piece naming its host, and ELM-33's dormer windows will
be ordinary `window`s with a `wallId` alongside them. The cost is the host check (decision 4) and
the diff rule (decision 8).

### 2. Measured on the slope, in the plane frame

`offsetAlongEaves`, `offsetUpSlope`, `width` and `height` are frame coordinates: X from the eaves
start, Y up the slope from the eaves line. A catalogue size such as MK04 780 × 980 goes in
unconverted. The window rectangle in the frame is `[a, a+w] × [b, b+h]`.

New shared geometry in `roof.ts`:

- `roofWindowRect(w)`: the frame rectangle.
- `framePoint(plane, x, y, z)`: a frame point in storey coordinates, shared by the IFC writer, the
  viewer and the tests.
- `roofWindowFootprint(plane, w)`: the underside rectangle's four plan points.

The offsets are non-negative, like `offsetAlongWall`. An outline can reach past its eaves start
(the bay's hip planes do, for the gutter overhang), but a window there would sit on the overhang,
which the fit check would allow and no real roof has. If one is ever needed, the offsets can be
loosened without changing the model files.

_Alternative: plan coordinates._ These would read like other outlines, but every catalogue size
would have to be divided by cos(pitch), and the result would not be integer millimetres.

### 3. Height through the plane: flush with the top surface

The window's frame and panes lie in the slope. Its outer face is flush with the plane's top surface
(local z = t), which is where a Velux sits, at the tile line. They then extend into the roof by the
frame depth (70 mm) and pane depth (50 mm), each centred as in a wall window.

The window's placement uses:

- X = frame X;
- Z = frame Y (up the slope, the wall window's "up");
- Y = −frame Z (into the roof, the wall window's "through").

This is right-handed, so `windowDivision` and `piece` are reused unchanged.

_Alternative: centred in the thickness, as a wall window is centred in its wall._ That is simpler,
but the glass would be recessed 100 mm in a 200 mm roof and look sunk from outside.

### 4. Checks

All the checks below are in `src/backend/checks/model.ts`, beside the opening checks:

- **Host.** The `roofPlaneId` must be a plane of a roof on the same storey, found from that
  storey's roofs.
- **Fit.** Test the rectangle against the plane's profile at z = 0, and against the profile moved
  `t·tan p` up the slope at z = t. Because the cut is square to the slope and the body is sheared,
  those two faces bound it. The test is "rectangle inside polygon": all four corners are inside, and
  no polygon edge crosses the rectangle's interior. Profile outlines can be concave (the attic rear
  plane has a notch), so a bounding-box test is not enough. The ERROR names the face (underside or
  top surface) and the furthest corner's distance outside, to the nearest millimetre.
- **Overlap.** Two rectangles on the same plane overlap when they share area, as an open-interval
  test with 1e-6 tolerance, as for wall openings. The ERROR is reported against both.
- **Component and glass.** The checks already branch on `kind` and treat `window` as needing a
  window component. Roof windows join the window branch, with `height` read as the length up the
  slope.

### 5. IFC: cut and fill, with the cut reusable

There is a new `roofOpening(plane, rect, planeEntity, planePlacement, id)` method. It writes:

- the `IfcOpeningElement` (`OPENING`), placed in the plane's frame at (a, b, −10), with a
  rectangle profile extruded along local Z by t + 20;
- the `IfcRelVoidsElement` to the plane's `IfcSlab`.

It returns the opening and its placement. The roof window then writes:

- an `IfcWindow` `SKYLIGHT` with the decision-3 placement and the wall window's pieces;
- `IfcRelFillsElement`;
- component instance registration.

ELM-33 can call `roofOpening` alone.

Writing order:

1. `roofPlane()` returns its entity and placement.
2. `roof()` keeps them in a map keyed by plane id.
3. After the storey's roofs, the storey loop writes each roof window from `storey.openings.filter(isRoofWindow)`.
4. The `IfcWindow` joins `contained`.

Walls and wall openings are untouched, so wall-only models are byte-identical.

The GlobalIds are `guid(`${id}#opening`)`, `#voids` and `#fills`, the same scheme as wall openings.

`IfcWindowType` becomes `SKYLIGHT` when every instance of the component is a roof window. The
writer already has the instance lists by component, so it records which kind used each one.

### 6. Round-trip

The changes are in `roundtrip.ts`:

- `roofPlaneVolumes` subtracts `w·h·t` per roof window on the plane. That is exact because the fit
  check keeps the cut box inside both faces, where the plane's cross-section along the normal is
  exactly t.
- `openingVolumes` already computes a window's volume from `windowDivision`. Roof windows take the
  same branch.

### 7. Viewer

`unitIndex` and `itemsOf` decide what joins the roof unit through a `planes` set. That becomes one
shared `roofPartIds(model)` in `src/frontend/lib/storeys.ts`, covering plane ids and roof-window
ids. Both callers use it, so they cannot disagree.

Diff:

- `statusById` already gives an opening its own status;
- the dressing's `shown()` is unit-based, so outlines and ghosts follow the roof;
- `flyToChange` currently picks the Roof notch for "a plane of a roof". It is widened to
  "an id in `roofPartIds`".

Hover and Ids need no change. Roof windows have no plan overlay labels, because `labels.ts` filters
`isWallOpening`.

### 8. Diff

`changedIds` holds a changed roof's id, not its planes' ids, because planes are compared within
their roof. So `diff/index.ts` maps each plane id to its roof id. A roof window is changed when the
roof holding its `roofPlaneId` is changed, or its component is, as with the existing host-wall
rule.

### 9. Constraints

`lookup(ix, p.opening, ["door", "window"], …)` already rejects a `roof window` node kind. That
gives the specified error once the id node kind is `"roof window"` (kinds table: `opening.kind ===
"roofWindow" ? "roof window" : opening.kind`). The only addition is a test.

### Treatment sheet

| Aspect           | Decision                                                                                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shape            | `{ kind: "roofWindow", id, name?, componentId?, roofPlaneId, offsetAlongEaves, offsetUpSlope, width, height }` in `storey.openings`                                       |
| IFC              | `IfcOpeningElement` voiding the plane's `IfcSlab ROOF`, filled by `IfcWindow SKYLIGHT` (contained in the storey); `IfcWindowType SKYLIGHT` when used only by roof windows |
| Plan             | Not drawn (above the cut, like the roof); plans byte-identical                                                                                                            |
| Viewer           | Existing glazing and frame colours; belongs to the `roof:<storey>` unit; no plan recolour change                                                                          |
| Checks           | Host plane on the storey; fits at the underside and the top surface; no overlap on a plane; window component; room for glass                                              |
| Colour           | None new: `glazing` and `frame`                                                                                                                                           |
| Revisions / diff | Already an opening in the kinds table, with node kind `roof window`; changed with its roof or component                                                                   |
| Plan-versus-3D   | Unaffected. The comparison renders storeys without their roofs (ELM-31's _Plan and 3D comparison_ scenario), and roof windows go with the roof                            |

## Risks / Trade-offs

- **The top-surface fit is easy to get backwards.** The top surface shifts up the slope, so it binds
  at the downhill edge, not the ridge. → One test on each edge, with the 45° / 200 mm numbers from
  the spec.
- **A window flush with the top may sit proud of the IFC cut by up to 10 mm, if the pieces' depth
  is miscounted.** → An IFC test that the frame's outer face lies at local z = t.
- **Concave plane outlines.** → The fit test is a true rectangle-in-polygon test. It is unit-tested
  on the attic rear plane's notch.
- **Narrowing at 19 sites is mechanical but wide.** → It is done first and on its own (task 1),
  with typecheck and the existing suite passing before any roof-window behaviour lands.
- **ELM-30 is merged but not archived, and its delta replaces _Fixed set of element types_.**
  Archiving the two in either order can drop the other's wording. → Archive ELM-30 before ELM-32,
  then rebase this delta on the archived text (workflow follow-up).
- **Williamson Street is not on `main` and has no roof.** → Its first use is the last task group.
  It needs that model merged first, and a roof over its first storey, which the listing only lets
  us estimate.

## Migration Plan

No migration is needed. `roofWindow` is a new optional kind; existing models and their outputs are
unchanged.
