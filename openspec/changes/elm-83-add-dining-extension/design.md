# Design

## Context

See proposal.md — Why. The starting point is `elmstead@stairwell-extension` (the parent
revision). Plan axes: +x rear/garden, +y party wall (compass south); the end wall (compass
north) is at y = 0, inner face 450. Levels: basement −2550 (2400 clear), ground 0, first
+3100; the first-floor rear window (`window-bedroom-first`) has a 500 sill → +3600 absolute.

After the parent revision the gap is y 0–4925 (4475 clear from the end wall's inner face to
the extension right wall's outer face), x > 9025: the sunken patio at basement level, open
air above. Parent constants (module-private, so read them off parent elements): rear outer
face x = 12175 (`face(wallOf(parent,"wall-extension-rear"),"east")`), right wall outer face
y = 4925 (`face(wallOf(parent,"wall-extension-right"),"south")`), rear inner 11825, right
inner 5275, outside walls t350. The plot boundary tapers: `plotBoundaryY(x)` from
`shared.ts`, = 168 at x = 12175. The parent's `wall-extension-right-*` walls already close
the gap's south side continuously from −2550 to +4550, and `door-back-basement` in the
basement one opens into the gap. The core's rear walls (`wall-rear-basement`, `wall-rear`)
close the west side and carry the measured openings that must stay put.

## Goals / Non-Goals

**Goals:**

- Two rooms, one per storey, ~2.8 m deep × ~4.4 m wide clear, flush with the parent's rear
  face so the rear elevation reads as one continuous addition.
- 2.8 m centred glazing per floor with ~800 mm return walls: basement sliding patio doors
  (sill 0, head 2100), ground window (sill 700, head 2900, 2200 high — sill raised per owner,
  22 Dec 2026, head kept under the 400 mm roof), four columns with a horizontal bar 400 mm
  from the top on the ground window.
- Flat roof top +3500, 100 mm below the first-floor sill; a 400 mm insulated warm roof on
  3100 mm walls (dining clear 3.10 m — still taller than the house's 2.9 m ground rooms;
  thickness chosen by the owner, 18 Dec 2026).
- Patio keeps its steps and a ~1.9 m strip; every measured constraint passes untouched.

**Non-Goals:**

- Roof lantern (later nested revision), furnishings, base or parent edits, new storeys,
  constraint changes. Rainwater for the flat roof IS in scope (user, 18 Dec 2026): the
  parent's rear downpipe would otherwise fall through the dining room.

## Decisions

- **South closure: reuse the parent's right walls** (no new south wall). Alternative: a
  self-contained four-wall box butting them — rejected: a 700 mm double wall, and the
  parent's basement back door would open into solid wall. At basement and first the parent's
  right walls (body y 4925–5275, covering on the 4925 face → finished 4910) close the south
  side. At ground the parent has no wall east of x 9025: its stair well is open north, so the
  dining's south edge opens onto the stair — the dining's circulation from the hall; the
  bedroom door is a second route. Left open as my call, flagged to the owner: a wall there
  would leave the dining reachable only through the bedroom.
- **North wall follows the taper**, `wall(id, pt(9025,-15), pt(12190,154), t350, justification
"left")` (body inside the plot), per storey. Alternative: straight at y = 450 — rejected
  by the user: leaves a 300–450 mm dead sliver of patio outside it. Diagonal wall: `face()`
  throws on it, so rooms/openings use explicit coordinates, not `face`. **Justification is
  "left", not "right"** (user report, 18 Dec 2026): `faceOffsets` puts "right" at −t along
  perpLeft, which for an east-running wall is NORTH — outside the plot, standing the wall
  350 mm proud of the painted end wall. "left" (+t, south) is the inside. A test pins
  `faceOffsets` and the footprint's min y so the side cannot invert again.
- **Rear wall** `wall(id, pt(12190,154), pt(12190,4925), t350, justification "left")` (body
  west, outer face east = 12190), h2400 basement / h3350 ground. **No covering on any new
  wall** (user, 18 Dec 2026): the infill reads as bare masonry against the parent's green.
  Known limitation accepted: the plan's overall dimension along the tapered north wall's
  inner face prints unrounded (8774.5032…); the pipeline does not round diagonal face
  offsets, and no pipeline change is in scope.
- **Slabs:** update `slab-basement` to reach both new bare outer faces — step out 15 at the
  end-wall junction, taper north, x = 12190 east down to y = 4925, then the parent's own
  corners (review fix, 18 Dec 2026: the first edit left a 15 mm north strip and a diagonal
  east edge unsupported); new `slab-ground-dining` (top 0, t150); trim `slab-basement-patio`
  to `[(12190,169),(14200,277),(14200,5225),(12190,5225)]` (points read off the parent slab).
  The 15 mm strip x 12175–12190, y 4925–5225 stays uncovered: it lies under the parent rear
  wall's covering, the same overhang convention as the house end wall's covering.
  The flat roof is a **roof element** (`roof-dining`, one pitch-0 plane, underside 3100 =
  wall tops, t400 insulated, top 3500), not a slab: the viewer draws a storey's roofs only
  once the Roof notch or a storey above is shown, so the ground floor alone sees into the
  room (user, 18 Dec 2026). The ground floor slab keeps its own 150 thickness.
- **Boundary splits:** replace `wall-patio-retaining-end` and `wall-garden-boundary` as
  their parent selves with start moved to (12190,169); the west segments disappear into the
  new north wall. `gate-garden` moves with its wall, so re-place it:
  `offsetAlongWall -= round(hypot(3165,169))` = 3170.
- **Rooms:** outlines `[(9025,335),(11840,485),(11840,4910),(9025,4910)]`: the north edge lies
  on the tapered wall's inner face (its outside line shifted 350 along perpLeft, floored to
  stay in the clear), not on the house end wall's inner face 450, which bounds the rooms only
  at x = 9025 (review fix, 18 Dec 2026). Names "Patio Room" (provisional) and "Dining Room".
- **Glazing centred** on the rear wall's clear span (y 485–4910): centre y 2698, width 2800
  → returns 813/812. Basement: sliding patio set as a **window at sill 0** (component
  `window-type-patio-slider`, 4 glazed columns), following the neighbour's bifold precedent —
  a door element would draw a default swing arc on the plan and sliding leaves have none.
  Ground: window component `window-type-dining-picture`, sill 700, 2200 high (head 2900, a
  200 mm ring beam below the 3100 underside; sill raised per owner, 22 Dec 2026). Its glazing
  keeps the four columns but adds a horizontal bar 400 mm from the top: rows are ratios bottom
  to top over the pane space inside frame and bars (2200 − 120 − 40 = 2040), so [1640, 400]
  gives a 400 mm top pane; the slider keeps rows [1].
- **Dining entry:** new `door-bedroom-dining` in `wall-rear`'s free stretch, centred y 1500,
  768 × 2100, `internalDoor`, opensInto east, hingeAt south. `window-bedroom` stays beside
  it as an internal window. The bathroom's rear stretch (675 mm) is too narrow for a door.
- **Flush finished faces (user report, 18 Dec 2026):** the house and parent carry a 15 mm
  covering outside their bare faces, so a bare new wall at the bare line left the painted
  end wall standing 15 mm proud at the junction. The new outside faces therefore sit
  `COVERING_THICKNESS` (15) out: north face from (9025,−15) along the taper to (12190,154),
  rear face x = 12190; rooms' south limit = the parent's finished face 4910; the rear wall
  runs to the parent's bare line 4925 to fill the corner behind its covering. The boundary
  walls and patio trim stay on the plot line at x = 12190 (y 169); the gate offset comes
  back 3170.
- **Drainage (user, 18 Dec 2026):** `downpipe-rear` bottom moved from −2550 to +3500 so the
  main roof's rear gutter discharges onto the flat roof instead of through the dining room;
  the flat roof falls to `gutter-dining-rear` on its rear edge, centred x = 12220 (base 3445)
  so its 100-wide channel's inner lip at 12170 stands 20 mm under the roof edge 12190 and
  catches the water (review fix: at +60 the lip missed the roof by 10 mm).
  `downpipe-dining-rear` stood on the gutter's line at (12220, 600), clear of the boundary
  and retaining walls' bodies — **removed (user, 18 Dec 2026)**: no pipe on the outside
  corner. The gutter remains, level, with no outlet yet; its discharge is a later decision
  (a scupper, a carrier to the parent's rear downpipe, or a pipe elsewhere).
- **Measured openings stay** as internal openings: the Garden Room's patio pair now opens
  into the Patio Room, which borrows the Garden Room's daylight onward through its own
  glazing. Constraints survive unchanged; nothing is removed to pass a check.

## Risks / Trade-offs

- [Garden Room loses direct outdoor access and light] → its glazed patio pair stays as
  internal doors into the fully glazed Patio Room; flag to the owner in the viewer review.
- [Patio shrinks from 5 m to a ~1.9 m strip] → `patio-depth` measures wall-to-wall and both
  walls stay, so it passes; the steps and cheek walls are kept. Owner accepted the trade.
- [Gate drifts when the boundary wall's start moves] → re-place its offset in the same
  revision; a test pins its plan position against the parent.
- [Tapered wall junctions gap or overlap] → tests pin exact endpoints at (9025,−15),
  (12190,154), the wall body side, the basement slab under both bare faces and the room
  outline on the inner face; look at the plan and se 3D view.
- [Roof blocks the first-floor window] → top +3500 pinned 100 mm below the +3600 sill by a
  test; roof outline equals the ground slab outline so no slit at the walls.
- [Dining clear 3.10 m reads odd against the house's 2.9 m] → the owner's explicit roof-height
  and insulation-thickness calls; visible in the se view for correction.

## Open Questions

- The basement room's purpose and final name ("Patio Room" is a placeholder label only).
- The lantern's size, position and kerb detail — its own later revision, copying the
  neighbour's kerb-slab + two-glazed-planes + roof-windows construction.
